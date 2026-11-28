import type { Session } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import { backendEnabled, supabase } from '../lib/supabase';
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
 * Holds the signed-in session and keeps plan inputs + history in sync with the cloud.
 * Local-first: the app works without an account; signing in backs up and restores data.
 * Conflict rule: whichever side changed last wins.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const store = useStore();
  const [session, setSession] = useState<Session | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('off');
  const [syncError, setSyncError] = useState<string>();
  const reconciledFor = useRef<string | null>(null);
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

  // 1) On sign-in: pull or push once.
  useEffect(() => {
    if (!supabase || !userId || !store.hydrated) {
      if (!userId) reconciledFor.current = null;
      return;
    }
    if (reconciledFor.current === userId) return;
    let cancelled = false;
    (async () => {
      setSyncStatus('syncing');
      const { data, error } = await supabase!.from('user_state').select('*').eq('user_id', userId).maybeSingle();
      if (cancelled) return;
      if (error) {
        setSyncStatus('error');
        setSyncError(error.message);
        return;
      }
      const local = latest.current;
      const remoteNewer = data && (!local.profile || (local.modifiedAt ?? '') < data.updated_at);
      if (remoteNewer) {
        local.applyRemote({ profile: data.profile ?? undefined, adjustments: data.adjustments, log: data.log }, data.updated_at);
      } else if (local.profile) {
        const { error: pushErr } = await supabase!.from('user_state').upsert({
          user_id: userId,
          profile: local.profile,
          adjustments: local.adjustments,
          log: local.log,
          updated_at: local.modifiedAt ?? new Date().toISOString(),
        });
        if (pushErr) {
          setSyncStatus('error');
          setSyncError(pushErr.message);
          return;
        }
      }
      reconciledFor.current = userId;
      setSyncStatus('synced');
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, store.hydrated]);

  // 2) After that: push every local change (debounced).
  useEffect(() => {
    if (!supabase || !userId || reconciledFor.current !== userId || !store.modifiedAt) return;
    const t = setTimeout(async () => {
      setSyncStatus('syncing');
      const s = latest.current;
      const { error } = await supabase!.from('user_state').upsert({
        user_id: userId,
        profile: s.profile ?? null,
        adjustments: s.adjustments,
        log: s.log,
        updated_at: s.modifiedAt,
      });
      if (error) {
        setSyncStatus('error');
        setSyncError(error.message);
      } else {
        setSyncStatus('synced');
        setSyncError(undefined);
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [userId, store.modifiedAt]);

  return <Ctx.Provider value={{ enabled: backendEnabled, session, syncStatus: userId ? syncStatus : 'off', syncError: userId ? syncError : undefined }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
