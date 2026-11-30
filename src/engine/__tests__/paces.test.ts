import { expect, test } from '@jest/globals';

import type { Activity } from '../activities';
import { applyPaces, buildPaceProfile, fiveKFromActivities, formatDuration, formatPace, riegel } from '../paces';
import { buildPlan } from '../plan';
import type { Profile } from '../types';

const profile: Profile = {
  name: 'T', race: 'half', raceDate: '2027-03-21', planStart: '2026-11-26', level: 'intermediate',
  currentWeeklyHours: 3, longestRecentMinutes: 60, availableDays: [1, 3, 5, 6], preferredTime: 'morning',
  weekdayMaxMinutes: 60, weekendMaxMinutes: 150, budget: 150, ownedGear: [],
};
const run = (o: Partial<Activity>): Activity => ({ id: Math.random().toString(36), sourceName: 'Garmin', sport: 'run', start: '', date: '2026-11-20', minutes: 50, distanceKm: 10, ...o });

test('riegel and formatting', () => {
  expect(riegel(20, 5, 10)).toBeCloseTo(41.7, 1);
  expect(formatPace(5.5)).toBe('5:30');
  expect(formatPace(4.999)).toBe('5:00');
  expect(formatDuration(105.5)).toBe('1:45:30');
});

test('5K estimate takes best recent run and ignores walks, old runs, glitches', () => {
  const acts = [run({}), run({ minutes: 25, distanceKm: 5 }), run({ sport: 'walk', minutes: 20, distanceKm: 5 }), run({ date: '2026-08-01', minutes: 18, distanceKm: 5 }), run({ minutes: 5, distanceKm: 5 })];
  expect(fiveKFromActivities(acts, '2026-11-27')).toBeCloseTo(24.0, 0);
  expect(fiveKFromActivities([], '2026-11-27')).toBeUndefined();
});

test('race result beats Apple Health estimate', () => {
  const pp = buildPaceProfile({ ...profile, recentRace: { distanceKm: 5, minutes: 22 } }, [run({ minutes: 25, distanceKm: 5 })], '2026-11-27')!;
  expect(pp.source).toBe('race');
  expect(pp.fiveKMinutes).toBe(22);
  expect(pp.predictedRunMinutes!).toBeGreaterThan(95);
  expect(pp.predictedRunMinutes!).toBeLessThan(105);
  expect(pp.easy[0]).toBeGreaterThan(pp.tempo[1]);
  expect(pp.tempo[0]).toBeGreaterThan(pp.interval[1]);
});

test('run sessions get targets, others do not', () => {
  const pp = buildPaceProfile(profile, [run({ minutes: 25, distanceKm: 5 })], '2026-11-27');
  const plan = applyPaces(buildPlan(profile, []), pp, 'half');
  const all = plan.weeks.flatMap((w) => w.sessions);
  all.filter((s) => s.discipline === 'run').forEach((s) => expect(s.target).toBeDefined());
  all.filter((s) => s.discipline === 'strength').forEach((s) => expect(s.target).toBeUndefined());
  expect(all.some((s) => s.target?.startsWith('Tempo'))).toBe(true);
  expect(all.find((s) => s.kind === 'race')!.target).toMatch(/Goal pace/);
});
