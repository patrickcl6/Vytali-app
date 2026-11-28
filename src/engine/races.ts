import type { Level, RaceId } from './types';

export type Sport = 'run' | 'tri' | 'hyrox';

export interface RaceSpec {
  id: RaceId;
  label: string;
  distance: string;
  sport: Sport;
  /** Peak weekly training hours by level */
  peakHours: Record<Level, number>;
  /** Longest run session we build towards (minutes) */
  longRunCap: number;
  /** Longest bike session for triathlons (minutes) */
  longBikeCap?: number;
  taperWeeks: number;
  /** Below this many weeks we warn the user the timeline is tight */
  idealWeeks: number;
  /** Approximate finish time for an intermediate athlete (minutes) */
  raceMinutes: number;
}

export const RACES: Record<RaceId, RaceSpec> = {
  '5k': {
    id: '5k', label: '5K', distance: '5 km run', sport: 'run',
    peakHours: { beginner: 2.5, intermediate: 4, advanced: 6 },
    longRunCap: 70, taperWeeks: 1, idealWeeks: 6, raceMinutes: 28,
  },
  '10k': {
    id: '10k', label: '10K', distance: '10 km run', sport: 'run',
    peakHours: { beginner: 3, intermediate: 4.5, advanced: 7 },
    longRunCap: 90, taperWeeks: 1, idealWeeks: 8, raceMinutes: 55,
  },
  half: {
    id: 'half', label: 'Half marathon', distance: '21.1 km run', sport: 'run',
    peakHours: { beginner: 4, intermediate: 6, advanced: 8 },
    longRunCap: 130, taperWeeks: 2, idealWeeks: 10, raceMinutes: 120,
  },
  marathon: {
    id: 'marathon', label: 'Marathon', distance: '42.2 km run', sport: 'run',
    peakHours: { beginner: 5, intermediate: 7.5, advanced: 10 },
    longRunCap: 180, taperWeeks: 3, idealWeeks: 16, raceMinutes: 240,
  },
  sprint_tri: {
    id: 'sprint_tri', label: 'Sprint triathlon', distance: '750 m / 20 km / 5 km', sport: 'tri',
    peakHours: { beginner: 4, intermediate: 6, advanced: 8 },
    longRunCap: 60, longBikeCap: 90, taperWeeks: 1, idealWeeks: 8, raceMinutes: 80,
  },
  olympic_tri: {
    id: 'olympic_tri', label: 'Olympic triathlon', distance: '1.5 km / 40 km / 10 km', sport: 'tri',
    peakHours: { beginner: 5.5, intermediate: 8, advanced: 10 },
    longRunCap: 80, longBikeCap: 150, taperWeeks: 2, idealWeeks: 12, raceMinutes: 160,
  },
  half_ironman: {
    id: 'half_ironman', label: 'Half Ironman (70.3)', distance: '1.9 km / 90 km / 21.1 km', sport: 'tri',
    peakHours: { beginner: 7, intermediate: 10, advanced: 13 },
    longRunCap: 120, longBikeCap: 240, taperWeeks: 2, idealWeeks: 16, raceMinutes: 330,
  },
  hyrox: {
    id: 'hyrox', label: 'HYROX', distance: '8 × 1 km run + 8 stations', sport: 'hyrox',
    peakHours: { beginner: 4, intermediate: 6, advanced: 8 },
    longRunCap: 80, taperWeeks: 1, idealWeeks: 8, raceMinutes: 85,
  },
};

export const RACE_LIST = Object.values(RACES);

export const MAX_SESSIONS: Record<Level, number> = {
  beginner: 4,
  intermediate: 5,
  advanced: 6,
};
