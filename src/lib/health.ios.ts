import {
  WorkoutActivityType,
  getMostRecentQuantitySample,
  isHealthDataAvailable,
  queryWorkoutSamples,
  requestAuthorization,
  subscribeToChanges,
} from '@kingstinct/react-native-healthkit';

import type { Activity, ActivitySport } from '../engine/activities';
import { toISODate } from '../engine/dates';
import type { HealthMetrics } from './health.types';

export type { HealthMetrics } from './health.types';

export const healthSupported = true;

const READ = [
  'HKWorkoutTypeIdentifier',
  'HKQuantityTypeIdentifierHeartRate',
  'HKQuantityTypeIdentifierRestingHeartRate',
  'HKQuantityTypeIdentifierVO2Max',
  'HKQuantityTypeIdentifierBodyMass',
  'HKQuantityTypeIdentifierDistanceWalkingRunning',
  'HKQuantityTypeIdentifierDistanceCycling',
  'HKQuantityTypeIdentifierDistanceSwimming',
] as const;

function sportOf(t: WorkoutActivityType): ActivitySport {
  switch (t) {
    case WorkoutActivityType.running:
      return 'run';
    case WorkoutActivityType.cycling:
      return 'bike';
    case WorkoutActivityType.swimming:
      return 'swim';
    case WorkoutActivityType.traditionalStrengthTraining:
    case WorkoutActivityType.functionalStrengthTraining:
    case WorkoutActivityType.highIntensityIntervalTraining:
    case WorkoutActivityType.crossTraining:
      return 'strength';
    case WorkoutActivityType.walking:
    case WorkoutActivityType.hiking:
      return 'walk';
    default:
      return 'other';
  }
}

function km(q?: { unit: string; quantity: number }): number | undefined {
  if (!q || !q.quantity) return undefined;
  if (q.unit === 'm') return q.quantity / 1000;
  if (q.unit === 'km') return q.quantity;
  if (q.unit === 'mi') return q.quantity * 1.60934;
  if (q.unit === 'yd') return q.quantity * 0.0009144;
  return undefined;
}

export async function requestHealthAccess(): Promise<boolean> {
  if (!isHealthDataAvailable()) return false;
  return requestAuthorization({ toRead: READ });
}

/** Workouts from every app that writes to Apple Health: Garmin Connect, Strava, Apple Watch, Coros, Polar… */
export async function fetchActivities(since: Date): Promise<Activity[]> {
  const workouts = await queryWorkoutSamples({
    limit: 0,
    ascending: false,
    filter: { date: { startDate: since } },
  });
  const out: Activity[] = [];
  for (const w of workouts) {
    const start = new Date(w.startDate);
    const end = new Date(w.endDate);
    const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
    if (minutes < 5) continue;
    let avgHr: number | undefined;
    try {
      const hr = await w.getStatistic('HKQuantityTypeIdentifierHeartRate', 'count/min');
      avgHr = hr?.averageQuantity?.quantity ? Math.round(hr.averageQuantity.quantity) : undefined;
    } catch {
      // some sources write no heart rate
    }
    out.push({
      id: w.uuid,
      sourceName: w.sourceRevision?.source?.name ?? 'Apple Health',
      sport: sportOf(w.workoutActivityType),
      start: start.toISOString(),
      date: toISODate(start),
      minutes,
      distanceKm: km(w.totalDistance),
      avgHr,
    });
  }
  return out;
}

export async function fetchMetrics(): Promise<HealthMetrics> {
  const safe = async <T,>(fn: () => Promise<T>) => {
    try {
      return await fn();
    } catch {
      return undefined;
    }
  };
  const [rhr, vo2, mass] = await Promise.all([
    safe(() => getMostRecentQuantitySample('HKQuantityTypeIdentifierRestingHeartRate', 'count/min')),
    safe(() => getMostRecentQuantitySample('HKQuantityTypeIdentifierVO2Max', 'ml/(kg*min)')),
    safe(() => getMostRecentQuantitySample('HKQuantityTypeIdentifierBodyMass', 'kg')),
  ]);
  return {
    restingHr: rhr ? Math.round(rhr.quantity) : undefined,
    vo2max: vo2 ? Math.round(vo2.quantity * 10) / 10 : undefined,
    weightKg: mass ? Math.round(mass.quantity * 10) / 10 : undefined,
  };
}

/** Calls back whenever a new workout lands in Apple Health (e.g. after a Garmin sync). */
export function onNewWorkouts(callback: () => void): () => void {
  const sub = subscribeToChanges('HKWorkoutTypeIdentifier', () => callback());
  return () => sub.remove();
}
