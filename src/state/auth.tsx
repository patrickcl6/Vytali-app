import type { Session } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import { backendEnabled, supabase } from '../lib/supabase';
import { pullAll, pushEvents, pushGoals, pushSnapshot } from '../lib/sync';
import { useStore } from './store';

type SyncStatus = 'off' | 'syncing' | 'synced' | 'error';

interface AuthCtx {
  enabled: boolean;
  session: Session | null;
  syncStatus: SyncStatus;
  syncError?: string;
}

const Ctx = createContext<AuthCtx>({ enabled: false, session: null, syncStatus: 'off' });

/**
 * Signed-in session + cloud sync.
 * Local-first: the app works without an account. Once signed in, goals and the full
 * event history live in the database; the phone keeps a copy for offline use.
 * - Events are append-only and merged by id, so nothing is ever lost or duplicated.
 * - The active goal: whichever side changed last wins.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const store = useStore();
  const [session, setSession] = useState<Session | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('off');
  const [syncError, setSyncError] = useState<string>();
  const reconciledFor = useRef<string | null>(null);
  const remoteGoalIds = useRef<Set<string>>(new Set());
  const pushing = useRef(false);
  const latest = useRef(store);
  useEffect(() => {
    latest.current = store;
  });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  const fail = (e: unknown) => {
    setSyncStatus('error');
    setSyncError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
  };

  // 1) On sign-in: pull everything, merge, decide which goal is current.
  useEffect(() => {
    if (!supabase || !userId || !store.hydrated) {
      if (!userId) reconciledFor.current = null;
      return;
    }
    if (reconciledFor.current === userId) return;
    let cancelled = false;
    (async () => {
      try {
        setSyncStatus('syncing');
        const remote = await pullAll(supabase!);
        if (cancelled) return;
        remoteGoalIds.current = new Set(remote.goals.map((g) => g.id));
        const local = latest.current;
        const remoteActive = [...remote.goals].reverse().find((g) => g.status === 'active');
        const useRemote = !!remoteActive && (!local.goal || local.goal.updatedAt < remoteActive.updatedAt);
        const currentId = useRemote ? remoteActive!.id : local.goal?.id;
        local.applyRemote({
          goal: useRemote ? remoteActive : undefined,
          pastGoals: remote.goals.filter((g) => g.id !== currentId),
          events: remote.events,
          gearEvents: remote.gearEvents,
        });
        reconciledFor.current = userId;
        setSyncStatus('synced');
        setSyncError(undefined);
      } catch (e) {
        if (!cancelled) fail(e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, store.hydrated]);

  // 2) Push anything new (debounced). Goals first, because events point to them.
  const pending =
    (store.goal && !store.goal.synced ? 1 : 0) +
    store.pastGoals.filter((g) => !g.synced).length +
    store.events.filter((e) => !e.synced).length +
    store.gearEvents.filter((e) => !e.synced).length;

  useEffect(() => {
    if (!supabase || !userId || reconciledFor.current !== userId || !pending) return;
    const t = setTimeout(async () => {
      if (pushing.current) return;
      pushing.current = true;
      setSyncStatus('syncing');
      try {
        const s = latest.current;
        const goals = [...(s.goal && !s.goal.synced ? [s.goal] : []), ...s.pastGoals.filter((g) => !g.synced)];
        await pushGoals(supabase!, goals);
        if (s.goal && !remoteGoalIds.current.has(s.goal.id) && s.plan) {
          await pushSnapshot(supabase!, s.goal.id, s.plan);
        }
        for (const g of goals) remoteGoalIds.current.add(g.id);
        const known = remoteGoalIds.current;
        const events = s.events.filter((e) => !e.synced && known.has(e.goalId));
        const gear = s.gearEvents.filter((e) => !e.synced && known.has(e.goalId));
        await pushEvents(supabase!, events, gear);
        s.markSynced(
          events.map((e) => e.id),
          gear.map((e) => e.id),
          s.goal?.updatedAt,
        );
        setSyncStatus('synced');
        setSyncError(undefined);
      } catch (e) {
        fail(e);
      } finally {
        pushing.current = false;
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [userId, pending]);

  return (
    <Ctx.Provider value={{ enabled: backendEnabled, session, syncStatus: userId ? syncStatus : 'off', syncError: userId ? syncError : undefined }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  return useContext(Ctx);
}
