import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { matchActivities, type Activity } from '../engine/activities';
import { today as todayISO } from '../engine/dates';
import {
  activeGearEvents,
  activeSessionEvents,
  deriveFromEvents,
  deriveGear,
  uuid,
  type AdjustReason,
  type GearAction,
  type GearEvent,
  type PeriodType,
  type SessionEvent,
} from '../engine/events';
import { applyPaces, buildPaceProfile, type PaceProfile } from '../engine/paces';
import { buildPlan } from '../engine/plan';
import type { Adjustment, Plan, Profile, Session, SessionLog, SessionStatus } from '../engine/types';
import type { HealthMetrics } from '../lib/health.types';

const KEY = 'vytali/state/v2';
const LEGACY_KEY = 'vytali/state/v1';

export interface CalendarState {
  enabled: boolean;
  calendarId?: string;
  eventIds: Record<string, string>; // sessionId -> calendar event id
  lastSync?: string;
}

export interface HealthState {
  connected: boolean;
  lastSync?: string;
  activities: Activity[];
  metrics: HealthMetrics;
}

export type GoalStatus = 'active' | 'finished' | 'ended';

export interface Goal {
  id: string;
  profile: Profile;
  status: GoalStatus;
  finished?: boolean; // "Did you finish?" — the north-star answer
  createdAt: string;
  updatedAt: string;
  synced?: boolean; // local only: this version is in the cloud
}

interface State {
  hydrated: boolean;
  goal?: Goal;
  pastGoals: Goal[];
  events: SessionEvent[]; // append-only
  gearEvents: GearEvent[]; // append-only
  calendar: CalendarState;
  health: HealthState;
}

export interface RemoteData {
  goal?: Goal;
  pastGoals: Goal[];
  events: SessionEvent[];
  gearEvents: GearEvent[];
}

type Action =
  | { type: 'hydrate'; state: Partial<State> }
  | { type: 'setProfile'; profile: Profile }
  | { type: 'addEvents'; events: SessionEvent[] }
  | { type: 'addGearEvents'; events: GearEvent[] }
  | { type: 'setCalendar'; calendar: CalendarState }
  | { type: 'setHealth'; health: HealthState }
  | { type: 'applyRemote'; data: RemoteData }
  | { type: 'markSynced'; eventIds: string[]; gearIds: string[]; goalUpdatedAt?: string }
  | { type: 'reset' };

const initial: State = {
  hydrated: false,
  pastGoals: [],
  events: [],
  gearEvents: [],
  calendar: { enabled: false, eventIds: {} },
  health: { connected: false, activities: [], metrics: {} },
};

const now = () => new Date().toISOString();

function mergeById<T extends { id: string; synced?: boolean }>(local: T[], remote: T[]): T[] {
  const map = new Map(local.map((e) => [e.id, e]));
  for (const r of remote) map.set(r.id, { ...r, synced: true });
  return [...map.values()];
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.state, hydrated: true };
    case 'setProfile': {
      const p = action.profile;
      const g = state.goal;
      const sameGoal = g && g.status === 'active' && g.profile.race === p.race && g.profile.raceDate === p.raceDate;
      if (sameGoal) return { ...state, goal: { ...g, profile: p, updatedAt: now(), synced: false } };
      const t = now();
      const goal: Goal = { id: uuid(), profile: p, status: 'active', createdAt: t, updatedAt: t };
      const pastGoals = g ? [...state.pastGoals, { ...g, status: g.status === 'active' ? 'ended' : g.status, updatedAt: t, synced: false } as Goal] : state.pastGoals;
      return { ...state, goal, pastGoals };
    }
    case 'addEvents':
      return { ...state, events: [...state.events, ...action.events] };
    case 'addGearEvents':
      return { ...state, gearEvents: [...state.gearEvents, ...action.events] };
    case 'setCalendar':
      return { ...state, calendar: action.calendar };
    case 'setHealth':
      return { ...state, health: action.health };
    case 'applyRemote':
      return {
        ...state,
        goal: action.data.goal ? { ...action.data.goal, synced: true } : state.goal,
        pastGoals: mergeById(state.pastGoals, action.data.pastGoals),
        events: mergeById(state.events, action.data.events),
        gearEvents: mergeById(state.gearEvents, action.data.gearEvents),
      };
    case 'markSynced': {
      const ev = new Set(action.eventIds);
      const gi = new Set(action.gearIds);
      return {
        ...state,
        events: state.events.map((e) => (ev.has(e.id) ? { ...e, synced: true } : e)),
        gearEvents: state.gearEvents.map((e) => (gi.has(e.id) ? { ...e, synced: true } : e)),
        goal: state.goal && action.goalUpdatedAt === state.goal.updatedAt ? { ...state.goal, synced: true } : state.goal,
        pastGoals: state.pastGoals.map((g) => ({ ...g, synced: true })),
      };
    }
    case 'reset':
      return { ...initial, hydrated: true };
  }
}

/** Converts data saved by the first app version (plain log + adjustments) into goals + events. */
function migrateLegacy(saved: {
  profile?: Profile;
  adjustments?: Adjustment[];
  log?: SessionLog;
  calendar?: CalendarState;
  health?: HealthState;
}): Partial<State> {
  const carry: Partial<State> = {};
  if (saved.calendar) carry.calendar = saved.calendar;
  if (saved.health) carry.health = saved.health;
  if (!saved.profile) return carry;
  const t = now();
  const goal: Goal = { id: uuid(), profile: saved.profile, status: 'active', createdAt: t, updatedAt: t };
  const events: SessionEvent[] = [];
  for (const [sid, st] of Object.entries(saved.log ?? {})) {
    const adj = (saved.adjustments ?? []).find((a) => a.type === 'missed' && a.sessionId === sid);
    events.push({
      id: uuid(),
      goalId: goal.id,
      kind: st === 'done' ? 'done' : 'skip',
      sessionId: sid,
      sessionDate: adj?.date ?? sid.slice(0, 10),
      source: 'manual',
      createdAt: adj?.createdAt ?? t,
    });
  }
  for (const a of saved.adjustments ?? []) {
    if (a.type === 'missed') continue;
    events.push({ id: uuid(), goalId: goal.id, kind: 'period', period: { type: a.type, date: a.date, days: a.days, note: a.note }, source: 'manual', createdAt: a.createdAt });
  }
  return { ...carry, goal, events };
}

interface Store extends State {
  /** inputs of the active goal */
  profile?: Profile;
  plan?: Plan;
  adjustments: Adjustment[];
  /** pace zones + race prediction from a race result or Apple Health runs */
  paces?: PaceProfile;
  /** done / adjusted per session (manual + Apple Health) */
  status: SessionLog;
  /** sessionId -> Apple Health activity that completed it */
  matched: Record<string, Activity>;
  /** itemId -> bought / skipped / already_had */
  gearStatus: Record<string, Exclude<GearAction, 'undo'>>;
  setHealth: (h: HealthState) => void;
  applyRemote: (data: RemoteData) => void;
  markSynced: (eventIds: string[], gearIds: string[], goalUpdatedAt?: string) => void;
  setProfile: (p: Profile) => void;
  addAdjustment: (a: { type: PeriodType; date: string; days?: number; note?: string }) => void;
  setStatus: (s: Session, status: SessionStatus, reason?: AdjustReason) => void;
  clearStatus: (sessionId: string) => void;
  logGear: (itemId: string, action: Exclude<GearAction, 'undo'>, price?: number) => void;
  undoGear: (itemId: string) => void;
  setCalendar: (c: CalendarState) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          dispatch({ type: 'hydrate', state: { ...saved, health: saved.health ?? initial.health } });
          return;
        }
        const legacy = await AsyncStorage.getItem(LEGACY_KEY);
        dispatch({ type: 'hydrate', state: legacy ? migrateLegacy(JSON.parse(legacy)) : {} });
      } catch {
        dispatch({ type: 'hydrate', state: {} });
      }
    })();
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    const { hydrated, ...persist } = state;
    void hydrated;
    AsyncStorage.setItem(KEY, JSON.stringify(persist)).catch(() => {});
  }, [state]);

  const goalId = state.goal?.id;
  const profile = state.goal?.profile;

  const derived = useMemo(
    () => (goalId ? deriveFromEvents(state.events, goalId) : { adjustments: [], log: {}, healthDone: {} }),
    [state.events, goalId],
  );

  const paces = useMemo(
    () => (profile ? buildPaceProfile(profile, state.health.activities, todayISO()) : undefined),
    [profile, state.health.activities],
  );

  const plan = useMemo(
    () => (profile ? applyPaces(buildPlan(profile, derived.adjustments), paces, profile.race) : undefined),
    [profile, derived.adjustments, paces],
  );

  // New Apple Health matches are recorded once as 'done' events (source: health).
  useEffect(() => {
    if (!plan || !goalId || !state.health.activities.length) return;
    const used = new Set(Object.values(derived.healthDone));
    const fresh = matchActivities(plan, state.health.activities.filter((a) => !used.has(a.id)), derived.log);
    const entries = Object.entries(fresh);
    if (!entries.length) return;
    const sessions = new Map(plan.weeks.flatMap((w) => w.sessions).map((s) => [s.id, s]));
    dispatch({
      type: 'addEvents',
      events: entries.map(([sid, aid]) => ({
        id: uuid(),
        goalId,
        kind: 'done',
        sessionId: sid,
        sessionDate: sessions.get(sid)?.date,
        source: 'health',
        activityId: aid,
        createdAt: now(),
      })),
    });
  }, [plan, goalId, state.health.activities, derived.healthDone, derived.log]);

  const matched = useMemo(() => {
    const byId = new Map(state.health.activities.map((a) => [a.id, a]));
    const out: Record<string, Activity> = {};
    for (const [sid, aid] of Object.entries(derived.healthDone)) {
      const a = byId.get(aid);
      if (a) out[sid] = a;
    }
    return out;
  }, [derived.healthDone, state.health.activities]);

  const gearStatus = useMemo(() => (goalId ? deriveGear(state.gearEvents, goalId) : {}), [state.gearEvents, goalId]);

  const setStatus = useCallback(
    (session: Session, status: SessionStatus, reason?: AdjustReason) => {
      if (!goalId) return;
      dispatch({
        type: 'addEvents',
        events: [
          {
            id: uuid(),
            goalId,
            kind: status === 'done' ? 'done' : 'skip',
            sessionId: session.id,
            sessionDate: session.date,
            reason,
            oldMinutes: session.minutes,
            source: 'manual',
            createdAt: now(),
          },
        ],
      });
    },
    [goalId],
  );

  const clearStatus = useCallback(
    (sessionId: string) => {
      if (!goalId) return;
      const targets = activeSessionEvents(state.events, goalId, sessionId).map((e) => e.id);
      if (!targets.length) return;
      dispatch({ type: 'addEvents', events: [{ id: uuid(), goalId, kind: 'undo', sessionId, undoes: targets, source: 'manual', createdAt: now() }] });
    },
    [goalId, state.events],
  );

  const addAdjustment = useCallback(
    (a: { type: PeriodType; date: string; days?: number; note?: string }) => {
      if (!goalId) return;
      dispatch({ type: 'addEvents', events: [{ id: uuid(), goalId, kind: 'period', period: a, source: 'manual', createdAt: now() }] });
    },
    [goalId],
  );

  const logGear = useCallback(
    (itemId: string, action: Exclude<GearAction, 'undo'>, price?: number) => {
      if (!goalId) return;
      dispatch({ type: 'addGearEvents', events: [{ id: uuid(), goalId, itemId, action, price, createdAt: now() }] });
    },
    [goalId],
  );

  const undoGear = useCallback(
    (itemId: string) => {
      if (!goalId) return;
      const targets = activeGearEvents(state.gearEvents, goalId, itemId).map((e) => e.id);
      if (!targets.length) return;
      dispatch({ type: 'addGearEvents', events: [{ id: uuid(), goalId, itemId, action: 'undo', undoes: targets, createdAt: now() }] });
    },
    [goalId, state.gearEvents],
  );

  const setProfile = useCallback((p: Profile) => dispatch({ type: 'setProfile', profile: p }), []);
  const setHealth = useCallback((health: HealthState) => dispatch({ type: 'setHealth', health }), []);
  const applyRemote = useCallback((data: RemoteData) => dispatch({ type: 'applyRemote', data }), []);
  const markSynced = useCallback(
    (eventIds: string[], gearIds: string[], goalUpdatedAt?: string) => dispatch({ type: 'markSynced', eventIds, gearIds, goalUpdatedAt }),
    [],
  );
  const setCalendar = useCallback((calendar: CalendarState) => dispatch({ type: 'setCalendar', calendar }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const value: Store = {
    ...state,
    profile,
    plan,
    adjustments: derived.adjustments,
    paces,
    status: derived.log,
    matched,
    gearStatus,
    setHealth,
    applyRemote,
    markSynced,
    setProfile,
    addAdjustment,
    setStatus,
    clearStatus,
    logGear,
    undoGear,
    setCalendar,
    reset,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
