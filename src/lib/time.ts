import { parseISODate } from '../engine/dates';
import type { Profile, Session } from '../engine/types';

const START: Record<Profile['preferredTime'], [number, number]> = {
  morning: [7, 0],
  lunch: [12, 15],
  evening: [18, 30],
};

export function sessionStart(s: Session, p: Profile): Date {
  const d = parseISODate(s.date);
  const [h, m] = s.kind === 'race' ? [8, 0] : START[p.preferredTime];
  d.setHours(h, m, 0, 0);
  return d;
}
