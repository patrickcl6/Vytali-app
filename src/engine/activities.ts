import { addDays, diffDays } from './dates';
import type { Plan, Session, SessionLog } from './types';

export type ActivitySport = 'run' | 'bike' | 'swim' | 'strength' | 'walk' | 'other';

/** A completed workout from any source (Apple Health today; Strava/Garmin direct later). */
export interface Activity {
  id: string;
  sourceName: string; // e.g. "Garmin Connect", "Strava", "Apple Watch"
  sport: ActivitySport;
  start: string; // ISO datetime
  date: string; // local YYYY-MM-DD
  minutes: number;
  distanceKm?: number;
  avgHr?: number;
}

const COMPATIBLE: Record<Session['discipline'], ActivitySport[]> = {
  run: ['run'],
  bike: ['bike'],
  swim: ['swim'],
  strength: ['strength', 'other'],
  mixed: ['run', 'bike', 'strength', 'other'],
  mobility: ['other', 'strength', 'walk'],
};

function compatible(s: Session, a: Activity): boolean {
  if (s.kind === 'cross') return ['bike', 'swim', 'other', 'strength'].includes(a.sport);
  if (s.kind === 'brick') return a.sport === 'bike' || a.sport === 'run';
  return COMPATIBLE[s.discipline].includes(a.sport);
}

/**
 * Matches completed activities to planned sessions.
 * Same day first, then ±1 day (people shift sessions). An activity counts if it covers
 * at least 50% of the planned duration. Each activity and session is used once.
 * Sessions the user logged by hand are left alone.
 */
export function matchActivities(plan: Plan, activities: Activity[], log: SessionLog): Record<string, string> {
  const sessions = plan.weeks.flatMap((w) => w.sessions).filter((s) => !log[s.id]);
  const used = new Set<string>();
  const result: Record<string, string> = {};

  for (const window of [0, 1]) {
    for (const s of sessions) {
      if (result[s.id]) continue;
      let best: Activity | undefined;
      let bestScore = Infinity;
      for (const a of activities) {
        if (used.has(a.id)) continue;
        if (Math.abs(diffDays(a.date, s.date)) > window) continue;
        if (!compatible(s, a)) continue;
        if (a.minutes < s.minutes * 0.5) continue;
        const score = Math.abs(a.minutes - s.minutes) + Math.abs(diffDays(a.date, s.date)) * 60;
        if (score < bestScore) {
          best = a;
          bestScore = score;
        }
      }
      if (best) {
        used.add(best.id);
        result[s.id] = best.id;
      }
    }
  }
  return result;
}

export interface FitnessSnapshot {
  weeklyHours: number;
  longestMinutes: number;
  sessionsPerWeek: number;
  sources: string[];
}

/** Current fitness from the last 4 weeks of real workouts, used to prefill onboarding. */
export function fitnessFromActivities(activities: Activity[], today: string): FitnessSnapshot | undefined {
  const from = addDays(today, -28);
  const recent = activities.filter((a) => a.date >= from && a.date <= today && a.sport !== 'walk');
  if (!recent.length) return undefined;
  const total = recent.reduce((s, a) => s + a.minutes, 0);
  return {
    weeklyHours: Math.round((total / 60 / 4) * 2) / 2,
    longestMinutes: Math.round(Math.max(...recent.map((a) => a.minutes))),
    sessionsPerWeek: Math.round((recent.length / 4) * 10) / 10,
    sources: [...new Set(recent.map((a) => a.sourceName))],
  };
}

/** Pace in min/km for runs, for display. */
export function paceLabel(a: Activity): string | undefined {
  if (a.sport !== 'run' || !a.distanceKm || a.distanceKm < 0.5) return undefined;
  const pace = a.minutes / a.distanceKm;
  const m = Math.floor(pace);
  const s = Math.round((pace - m) * 60);
  return `${m}:${String(s).padStart(2, '0')} /km`;
}
