import { expect, test } from '@jest/globals';

import { fitnessFromActivities, matchActivities, paceLabel, type Activity } from '../activities';
import { buildPlan } from '../plan';
import type { Profile } from '../types';

const profile: Profile = {
  name: 'T', race: 'half', raceDate: '2027-03-21', planStart: '2026-11-26', level: 'intermediate',
  currentWeeklyHours: 3, longestRecentMinutes: 60, availableDays: [1, 3, 5, 6], preferredTime: 'morning',
  weekdayMaxMinutes: 60, weekendMaxMinutes: 150, budget: 150, ownedGear: [],
};
const plan = buildPlan(profile, []);
const sessions = plan.weeks.flatMap((w) => w.sessions);
const act = (o: Partial<Activity>): Activity => ({
  id: Math.random().toString(36), sourceName: 'Garmin Connect', sport: 'run',
  start: `${o.date}T07:00:00`, date: '2026-12-01', minutes: 40, ...o,
});

test('matches a same-day run of similar length', () => {
  const s = sessions.find((x) => x.date === '2026-12-01')!;
  const a = act({ date: s.date, minutes: s.minutes - 5 });
  expect(matchActivities(plan, [a], {})[s.id]).toBe(a.id);
});

test('matches a session shifted by one day', () => {
  const s = sessions.find((x) => x.date === '2026-12-01')!;
  const a = act({ date: '2026-12-02', minutes: s.minutes });
  expect(matchActivities(plan, [a], {})[s.id]).toBe(a.id);
});

test('ignores wrong sport, too-short activities and hand-logged sessions', () => {
  const s = sessions.find((x) => x.date === '2026-12-01')!;
  expect(matchActivities(plan, [act({ date: s.date, sport: 'bike', minutes: s.minutes })], {})[s.id]).toBeUndefined();
  expect(matchActivities(plan, [act({ date: s.date, minutes: 5 })], {})[s.id]).toBeUndefined();
  expect(matchActivities(plan, [act({ date: s.date, minutes: s.minutes })], { [s.id]: 'missed' })[s.id]).toBeUndefined();
});

test('one activity fills one session only', () => {
  const a = act({ date: '2026-12-05', minutes: 70 });
  const m = matchActivities(plan, [a], {});
  expect(Object.values(m).filter((id) => id === a.id).length).toBe(1);
});

test('fitness snapshot from last 4 weeks', () => {
  const acts = [
    act({ date: '2026-11-03', minutes: 60 }),
    act({ date: '2026-11-10', minutes: 90, sourceName: 'Strava' }),
    act({ date: '2026-11-20', minutes: 30 }),
    act({ date: '2026-09-01', minutes: 300 }),
  ];
  const f = fitnessFromActivities(acts, '2026-11-27')!;
  expect(f.longestMinutes).toBe(90);
  expect(f.weeklyHours).toBe(1);
  expect(f.sources.sort()).toEqual(['Garmin Connect', 'Strava']);
  expect(paceLabel(act({ minutes: 50, distanceKm: 10 }))).toBe('5:00 /km');
});
