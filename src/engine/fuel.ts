import { RACES } from './races';
import type { Plan, Profile, Session } from './types';

export function sessionFuel(s: Session, p: Profile): string | undefined {
  if (s.kind === 'race') return raceDayFuel(p).during;
  const endurance = s.discipline !== 'strength' && s.discipline !== 'mobility';
  if (endurance && s.minutes >= 150)
    return '60–90 g carbs per hour (2–3 gels or equivalent) + 500–750 ml fluid per hour with electrolytes. Rehearse your race fuel.';
  if (endurance && s.minutes >= 75)
    return '30–60 g carbs per hour (1–2 gels) + water. Carb-based meal 2–3 h before.';
  if (s.intensity === 'hard') return 'Carb-rich snack 1–2 h before. Carbs + 20–30 g protein within an hour after.';
  if (s.discipline === 'strength') return '20–30 g protein after the session.';
  return undefined;
}

export interface RaceFuel {
  carbLoad?: string;
  breakfast: string;
  during: string;
}

export function raceDayFuel(p: Profile): RaceFuel {
  const spec = RACES[p.race];
  const long = spec.raceMinutes >= 90;
  const carbG = p.weightKg ? `${Math.round(p.weightKg * 8)}–${Math.round(p.weightKg * 10)} g` : '8–10 g per kg of body weight';
  return {
    carbLoad: long
      ? `For the 36–48 h before the race, eat ${carbG} of carbs per day (rice, pasta, bread, potatoes) and cut back on fibre and fat.`
      : undefined,
    breakfast: long
      ? '2–3 h before the start: familiar carb-based breakfast (e.g. bagel or oats + banana), plus 500 ml fluid.'
      : '2–3 h before: light carb breakfast you have tested in training.',
    during:
      spec.raceMinutes >= 150
        ? '60–90 g carbs per hour from the start, plus fluid with electrolytes. Only use products you trained with.'
        : spec.raceMinutes >= 75
          ? '30–60 g carbs per hour (1–2 gels) and water at aid stations.'
          : 'No fuel needed during the race — water if it is hot.',
  };
}

/** Estimates gels needed for remaining training + race. ~1.5 gels per hour beyond the first hour. */
export function gelsNeeded(plan: Plan, fromDate: string): number {
  let gels = 0;
  for (const w of plan.weeks)
    for (const s of w.sessions) {
      if (s.date < fromDate) continue;
      if (s.discipline === 'strength' || s.discipline === 'mobility') continue;
      if (s.minutes >= 75) gels += Math.ceil(((s.minutes - 45) / 60) * 1.5);
    }
  return gels;
}
