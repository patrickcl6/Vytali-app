import type { Activity } from './activities';
import { addDays } from './dates';
import { RACES } from './races';
import type { Plan, Profile, RaceId, Session } from './types';

/**
 * Pace model.
 * 1. Fitness = an estimated 5K time, from a recent race result (best) or recent runs in Apple Health.
 * 2. Race predictions use Riegel's endurance formula: T2 = T1 × (D2 / D1)^1.06.
 * 3. Training paces are fixed ratios of 5K pace, in line with common pace-zone systems
 *    (easy ≈ 25–35% slower, threshold ≈ 6–9% slower, intervals ≈ 5K pace).
 */

const RIEGEL = 1.06;

const RUN_KM: Partial<Record<RaceId, number>> = {
  '5k': 5,
  '10k': 10,
  half: 21.0975,
  marathon: 42.195,
  sprint_tri: 5,
  olympic_tri: 10,
  half_ironman: 21.0975,
};

export type FitnessSource = 'race' | 'health';

export interface PaceProfile {
  /** 5K time in minutes */
  fiveKMinutes: number;
  source: FitnessSource;
  /** min/km */
  easy: [number, number];
  tempo: [number, number];
  interval: [number, number];
  /** goal race pace for the run leg, min/km (undefined for HYROX) */
  race?: number;
  /** predicted finish of the run (or run leg) in minutes */
  predictedRunMinutes?: number;
}

export function riegel(minutes: number, fromKm: number, toKm: number): number {
  return minutes * Math.pow(toKm / fromKm, RIEGEL);
}

/** Best 5K-equivalent from recent runs (≥3 km, last 8 weeks). Easy runs make this conservative. */
export function fiveKFromActivities(activities: Activity[], today: string): number | undefined {
  const from = addDays(today, -56);
  let best: number | undefined;
  for (const a of activities) {
    if (a.sport !== 'run' || !a.distanceKm || a.distanceKm < 3 || a.date < from || a.date > today) continue;
    const pace = a.minutes / a.distanceKm;
    if (pace < 2.5 || pace > 12) continue; // GPS glitches / walks
    const t5 = riegel(a.minutes, a.distanceKm, 5);
    if (best === undefined || t5 < best) best = t5;
  }
  return best;
}

export function buildPaceProfile(p: Profile, activities: Activity[], today: string): PaceProfile | undefined {
  let fiveK: number | undefined;
  let source: FitnessSource = 'health';
  if (p.recentRace && p.recentRace.distanceKm > 0 && p.recentRace.minutes > 0) {
    fiveK = riegel(p.recentRace.minutes, p.recentRace.distanceKm, 5);
    source = 'race';
  } else {
    fiveK = fiveKFromActivities(activities, today);
  }
  if (!fiveK) return undefined;

  const p5 = fiveK / 5;
  const runKm = RUN_KM[p.race];
  const predictedRunMinutes = runKm ? riegel(fiveK, 5, runKm) : undefined;
  return {
    fiveKMinutes: fiveK,
    source,
    easy: [p5 * 1.25, p5 * 1.35],
    tempo: [p5 * 1.06, p5 * 1.09],
    interval: [p5 * 0.98, p5 * 1.02],
    race: predictedRunMinutes && runKm ? predictedRunMinutes / runKm : undefined,
    predictedRunMinutes,
  };
}

export function formatPace(minPerKm: number): string {
  let m = Math.floor(minPerKm);
  let s = Math.round((minPerKm - m) * 60);
  if (s === 60) {
    m += 1;
    s = 0;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatRange([a, b]: [number, number]): string {
  return `${formatPace(a)}–${formatPace(b)} /km`;
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes * 60);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

function targetFor(s: Session, pp: PaceProfile, race: RaceId): string | undefined {
  if (s.discipline !== 'run' && s.kind !== 'brick') return undefined;
  if (s.kind === 'race') return pp.race ? `Goal pace ${formatPace(pp.race)} /km` : undefined;
  if (s.kind === 'brick') return pp.race ? `Run off the bike at ${formatPace(pp.race)} /km` : undefined;
  if (s.intensity === 'easy') return `Easy ${formatRange(pp.easy)}`;
  if (s.kind === 'quality') {
    if (/Tempo/.test(s.title)) return `Tempo ${formatRange(pp.tempo)}`;
    if (/Intervals/.test(s.title)) return `Intervals ${formatRange(pp.interval)}`;
    if (/Race-pace/.test(s.title) && pp.race) return `Race pace ${formatPace(pp.race)} /km`;
    return `Easy ${formatRange(pp.easy)}, strides fast but relaxed`;
  }
  if (s.kind === 'long') {
    const finish = /goal race pace/.test(s.description) && pp.race ? `, last 20 min at ${formatPace(pp.race)} /km` : '';
    return `Easy ${formatRange(pp.easy)}${finish}`;
  }
  if (s.kind === 'easy') return `Easy ${formatRange(pp.easy)}`;
  void race;
  return undefined;
}

/** Adds concrete pace targets to run sessions. Pure: returns a new plan. */
export function applyPaces(plan: Plan, pp: PaceProfile | undefined, race: RaceId): Plan {
  if (!pp) return plan;
  return {
    ...plan,
    weeks: plan.weeks.map((w) => ({
      ...w,
      sessions: w.sessions.map((s) => {
        const target = targetFor(s, pp, race);
        return target ? { ...s, target } : s;
      }),
    })),
  };
}

export function raceHasRunPrediction(race: RaceId): boolean {
  return RACES[race].sport !== 'hyrox';
}
