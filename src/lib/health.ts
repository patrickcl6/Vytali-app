// Fallback for web and Android. Android will use Health Connect (same shape) in a later step.
import type { Activity } from '../engine/activities';
import type { HealthMetrics } from './health.types';

export type { HealthMetrics } from './health.types';

export const healthSupported = false;

export async function requestHealthAccess(): Promise<boolean> {
  return false;
}

export async function fetchActivities(_since: Date): Promise<Activity[]> {
  return [];
}

export async function fetchMetrics(): Promise<HealthMetrics> {
  return {};
}

export function onNewWorkouts(_callback: () => void): () => void {
  return () => {};
}
