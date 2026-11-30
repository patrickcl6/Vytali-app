export type RaceId =
  | '5k'
  | '10k'
  | 'half'
  | 'marathon'
  | 'sprint_tri'
  | 'olympic_tri'
  | 'half_ironman'
  | 'hyrox';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type TimeOfDay = 'morning' | 'lunch' | 'evening';

/** 0 = Monday ... 6 = Sunday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Profile {
  name: string;
  race: RaceId;
  raceName?: string;
  raceDate: string; // YYYY-MM-DD
  planStart: string; // YYYY-MM-DD, anchors the plan so it stays stable
  level: Level;
  currentWeeklyHours: number;
  longestRecentMinutes: number;
  availableDays: Weekday[];
  preferredTime: TimeOfDay;
  weekdayMaxMinutes: number;
  weekendMaxMinutes: number;
  budget: number; // USD for gear + fuel until race day
  ownedGear: string[]; // gear item ids the user already has
  /** optional recent race result, the most accurate fitness signal */
  recentRace?: { distanceKm: number; minutes: number };
  heightCm?: number;
  weightKg?: number;
  bodyFatPct?: number;
}

export type Discipline = 'run' | 'bike' | 'swim' | 'strength' | 'mixed' | 'mobility';
export type Intensity = 'easy' | 'moderate' | 'hard';

export type SessionKind =
  | 'easy'
  | 'long'
  | 'quality'
  | 'strength'
  | 'swim'
  | 'bike_long'
  | 'bike_quality'
  | 'brick'
  | 'hyrox_sim'
  | 'cross'
  | 'mobility'
  | 'race';

export interface Session {
  id: string;
  date: string; // YYYY-MM-DD
  kind: SessionKind;
  discipline: Discipline;
  title: string;
  minutes: number;
  intensity: Intensity;
  description: string;
  fuel?: string;
  key: boolean;
  adjusted?: string; // human-readable reason if changed by recalibration
  target?: string; // concrete pace target, e.g. "Easy 6:10–6:40 /km"
}

export type Phase = 'base' | 'build' | 'peak' | 'taper' | 'race';

export interface Week {
  index: number;
  start: string; // Monday
  phase: Phase;
  deload: boolean;
  targetMinutes: number;
  sessions: Session[];
}

export interface Plan {
  weeks: Week[];
  notes: string[];
}

export type AdjustmentType = 'missed' | 'fatigue' | 'sick' | 'injury' | 'busy';

export interface Adjustment {
  id: string;
  type: AdjustmentType;
  date: string; // date the adjustment starts applying
  days?: number;
  sessionId?: string;
  note?: string;
  createdAt: string;
}

export type SessionStatus = 'done' | 'missed';
export type SessionLog = Record<string, SessionStatus>;
