import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { addDays, parseISODate, today } from '../engine/dates';
import { fetchActivities, fetchMetrics, healthSupported, onNewWorkouts, requestHealthAccess } from '../lib/health';
import type { Activity } from '../engine/activities';
import type { HealthMetrics } from '../lib/health.types';
import { useStore } from './store';

export interface HealthSnapshot {
  activities: Activity[];
  metrics: HealthMetrics;
}

const HISTORY_DAYS = 60;

/** Pulls workouts + metrics from Apple Health. */
export function useHealthSync() {
  const { setHealth, profile } = useStore();
  const planStart = profile?.planStart;

  const sync = useCallback(async (): Promise<HealthSnapshot> => {
    const from = planStart && planStart < today() ? planStart : today();
    const since = parseISODate(addDays(from, -HISTORY_DAYS));
    since.setHours(0, 0, 0, 0);
    const [activities, metrics] = await Promise.all([fetchActivities(since), fetchMetrics()]);
    setHealth({ connected: true, lastSync: new Date().toISOString(), activities, metrics });
    return { activities, metrics };
  }, [planStart, setHealth]);

  const connect = useCallback(async () => {
    const ok = await requestHealthAccess();
    if (!ok) throw new Error('Apple Health is not available on this device.');
    return sync();
  }, [sync]);

  return { supported: healthSupported, connect, sync };
}

/** Keeps data fresh: on app open, when the app returns to foreground, and when a new workout lands. */
export function useHealthAutoSync() {
  const { health } = useStore();
  const { sync, supported } = useHealthSync();

  useEffect(() => {
    if (!supported || !health.connected) return;
    sync().catch(() => {});
    const appSub = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync().catch(() => {});
    });
    const unsub = onNewWorkouts(() => sync().catch(() => {}));
    return () => {
      appSub.remove();
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, health.connected]);
}
