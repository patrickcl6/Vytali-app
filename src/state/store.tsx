import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

import { matchActivities, type Activity } from '../engine/activities';
import { today as todayISO } from '../engine/dates';
import { applyPaces, buildPaceProfile, type PaceProfile } from '../engine/paces';
import { buildPlan } from '../engine/plan';
import type { HealthMetrics } from '../lib/health.types';
import type { Adjustment, Plan, Profile, Session, SessionLog, SessionStatus } from '../engine/types';

const KEY = 'vytali/state/v1';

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

interface State {
  hydrated: boolean;
  profile?: Profile;
  adjustments: Adjustment[];
  log: SessionLog; // manual logs
  calendar: CalendarState;
  health: HealthState;
  /** last time plan inputs/history changed on this device (drives cloud sync) */
  modifiedAt?: string;
}

export interface SyncedData {
  profile?: Profile;
  adjustments: Adjustment[];
  log: SessionLog;
}

type Action =
  | { type: 'hydrate'; state: Partial<State> }
  | { type: 'setProfile'; profile: Profile }
  | { type: 'addAdjustment'; adjustment: Adjustment }
  | { type: 'setStatus'; session: Session; status: SessionStatus }
  | { type: 'clearStatus'; sessionId: string }
  | { type: 'setCalendar'; calendar: CalendarState }
  | { type: 'setHealth'; health: HealthState }
  | { type: 'applyRemote'; data: SyncedData; updatedAt: string }
  | { type: 'reset' };

const initial: State = {
  hydrated: false,
  adjustments: [],
  log: {},
  calendar: { enabled: false, eventIds: {} },
  health: { connected: false, activities: [], metrics: {} },
};

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const DATA_ACTIONS: Action['type'][] = ['setProfile', 'addAdjustment', 'setStatus', 'clearStatus', 'reset'];

function reducer(state: State, action: Action): State {
  const next = baseReducer(state, action);
  if (DATA_ACTIONS.includes(action.type)) return { ...next, modifiedAt: new Date().toISOString() };
  return next;
}

function baseReducer(state: State, action: Action): State {
  switch (action.type) {
    case 'applyRemote':
      return {
        ...state,
        profile: action.data.profile,
        adjustments: action.data.adjustments ?? [],
        log: action.data.log ?? {},
        modifiedAt: action.updatedAt,
      };
    case 'hydrate':
      return { ...state, ...action.state, hydrated: true };
    case 'setProfile':
      return { ...state, profile: action.profile };
    case 'addAdjustment':
      return { ...state, adjustments: [...state.adjustments, action.adjustment] };
    case 'setStatus': {
      const { session, status } = action;
      const log = { ...state.log, [session.id]: status };
      let adjustments = state.adjustments.filter((a) => !(a.type === 'missed' && a.sessionId === session.id));
      if (status === 'missed') {
        adjustments = [
          ...adjustments,
          { id: uid(), type: 'missed', sessionId: session.id, date: session.date, createdAt: new Date().toISOString() },
        ];
      }
      return { ...state, log, adjustments };
    }
    case 'clearStatus': {
      const log = { ...state.log };
      delete log[action.sessionId];
      return {
        ...state,
        log,
        adjustments: state.adjustments.filter((a) => !(a.type === 'missed' && a.sessionId === action.sessionId)),
      };
    }
    case 'setCalendar':
      return { ...state, calendar: action.calendar };
    case 'setHealth':
      return { ...state, health: action.health };
    case 'reset':
      return { ...initial, hydrated: true };
  }
}

interface Store extends State {
  plan?: Plan;
  /** pace zones + race prediction from a race result or Apple Health runs */
  paces?: PaceProfile;
  /** manual logs + sessions auto-completed from Apple Health */
  status: SessionLog;
  /** sessionId -> matched activity */
  matched: Record<string, Activity>;
  setHealth: (h: HealthState) => void;
  applyRemote: (data: SyncedData, updatedAt: string) => void;
  setProfile: (p: Profile) => void;
  addAdjustment: (a: Omit<Adjustment, 'id' | 'createdAt'>) => void;
  setStatus: (s: Session, status: SessionStatus) => void;
  clearStatus: (sessionId: string) => void;
  setCalendar: (c: CalendarState) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const saved = raw ? JSON.parse(raw) : {};
        dispatch({ type: 'hydrate', state: { ...saved, health: saved.health ?? initial.health } });
      })
      .catch(() => dispatch({ type: 'hydrate', state: {} }));
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    const { hydrated, ...persist } = state;
    AsyncStorage.setItem(KEY, JSON.stringify(persist)).catch(() => {});
  }, [state]);

  const paces = useMemo(
    () => (state.profile ? buildPaceProfile(state.profile, state.health.activities, todayISO()) : undefined),
    [state.profile, state.health.activities],
  );

  const plan = useMemo(
    () => (state.profile ? applyPaces(buildPlan(state.profile, state.adjustments), paces, state.profile.race) : undefined),
    [state.profile, state.adjustments, paces],
  );

  const matched = useMemo(() => {
    if (!plan) return {};
    const ids = matchActivities(plan, state.health.activities, state.log);
    const byId = new Map(state.health.activities.map((a) => [a.id, a]));
    const out: Record<string, Activity> = {};
    for (const [sid, aid] of Object.entries(ids)) {
      const a = byId.get(aid);
      if (a) out[sid] = a;
    }
    return out;
  }, [plan, state.health.activities, state.log]);

  const status = useMemo(() => {
    const s: SessionLog = { ...state.log };
    for (const sid of Object.keys(matched)) s[sid] = 'done';
    return s;
  }, [state.log, matched]);

  const applyRemote = useCallback(
    (data: SyncedData, updatedAt: string) => dispatch({ type: 'applyRemote', data, updatedAt }),
    [],
  );
  const setHealth = useCallback((health: HealthState) => dispatch({ type: 'setHealth', health }), []);
  const setProfile = useCallback((profile: Profile) => dispatch({ type: 'setProfile', profile }), []);
  const addAdjustment = useCallback(
    (a: Omit<Adjustment, 'id' | 'createdAt'>) =>
      dispatch({ type: 'addAdjustment', adjustment: { ...a, id: uid(), createdAt: new Date().toISOString() } }),
    [],
  );
  const setStatus = useCallback((session: Session, status: SessionStatus) => dispatch({ type: 'setStatus', session, status }), []);
  const clearStatus = useCallback((sessionId: string) => dispatch({ type: 'clearStatus', sessionId }), []);
  const setCalendar = useCallback((calendar: CalendarState) => dispatch({ type: 'setCalendar', calendar }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const value: Store = { ...state, plan, paces, status, matched, setHealth, applyRemote, setProfile, addAdjustment, setStatus, clearStatus, setCalendar, reset };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
