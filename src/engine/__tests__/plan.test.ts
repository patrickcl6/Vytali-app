import { test, expect } from "@jest/globals";
import { buildPlan, generateBasePlan } from '../plan';
import { buildGearPlan } from '../gear';
import { addDays } from '../dates';
import type { Profile, Adjustment } from '../types';

const base: Profile = {
  name: 'Test', race: 'half', raceDate: '2027-03-21', planStart: '2026-11-26',
  level: 'intermediate', currentWeeklyHours: 3, longestRecentMinutes: 60,
  availableDays: [1, 3, 5, 6], preferredTime: 'morning',
  weekdayMaxMinutes: 60, weekendMaxMinutes: 150, budget: 200, ownedGear: [], weightKg: 70,
};

const adj = (a: Partial<Adjustment>): Adjustment => ({ id: 'x', type: 'fatigue', date: '2026-12-01', createdAt: '2026-12-01T00:00', ...a } as Adjustment);

test('plan spans planStart to race with race last', () => {
  const p = generateBasePlan(base);
  const all = p.weeks.flatMap(w => w.sessions);
  expect(all[0].date >= base.planStart).toBe(true);
  const last = all[all.length - 1];
  expect(last.kind).toBe('race');
  expect(last.date).toBe(base.raceDate);
  expect(p.weeks[p.weeks.length - 1].phase).toBe('race');
  expect(p.weeks.some(w => w.phase === 'taper')).toBe(true);
  expect(p.weeks.some(w => w.deload)).toBe(true);
});

test('sessions respect availability and day caps', () => {
  const p = generateBasePlan(base);
  for (const s of p.weeks.flatMap(w => w.sessions)) {
    if (s.kind === 'race') continue;
    const wd = (new Date(s.date + 'T12:00').getDay() + 6) % 7;
    expect(base.availableDays).toContain(wd);
    expect(s.minutes).toBeLessThanOrEqual(wd >= 5 ? 150 : 60);
  }
});

test('volume progresses and long run grows', () => {
  const p = generateBasePlan(base);
  const longs = p.weeks.map(w => w.sessions.find(s => s.kind === 'long')?.minutes ?? 0);
  expect(Math.max(...longs)).toBeGreaterThan(longs[1]);
  expect(Math.max(...longs)).toBeLessThanOrEqual(130);
  expect(p.weeks[10].targetMinutes).toBeGreaterThan(p.weeks[1].targetMinutes);
});

test('fatigue makes next days easy and shorter', () => {
  const before = buildPlan(base, []).weeks.flatMap(w => w.sessions).filter(s => s.date >= '2026-12-01' && s.date < '2026-12-04');
  const after = buildPlan(base, [adj({ type: 'fatigue', date: '2026-12-01' })]).weeks.flatMap(w => w.sessions).filter(s => s.date >= '2026-12-01' && s.date < '2026-12-04');
  expect(after.length).toBe(before.length);
  after.forEach((s, i) => { expect(s.intensity).toBe('easy'); expect(s.minutes).toBeLessThanOrEqual(before[i].minutes); });
});

test('missed key session moves to next easy day', () => {
  const plan = buildPlan({ ...base, availableDays: [0, 1, 2, 3, 5] }, []);
  const week = plan.weeks[2];
  const key = week.sessions.find(s => s.key && s.kind !== 'long')!;
  const moved = buildPlan({ ...base, availableDays: [0, 1, 2, 3, 5] }, [adj({ type: 'missed', sessionId: key.id, date: key.date })]);
  const w2 = moved.weeks[2];
  expect(w2.sessions.some(s => s.adjusted?.includes('Moved from'))).toBe(true);
});

test('sick removes sessions; injury swaps runs for cross-training', () => {
  const sick = buildPlan(base, [adj({ type: 'sick', date: '2026-12-01', days: 3 })]).weeks.flatMap(w => w.sessions);
  expect(sick.filter(s => s.date >= '2026-12-01' && s.date < '2026-12-04').length).toBe(0);
  const inj = buildPlan(base, [adj({ type: 'injury', date: '2026-12-01', days: 7 })]).weeks.flatMap(w => w.sessions);
  inj.filter(s => s.date >= '2026-12-01' && s.date < '2026-12-08').forEach(s => expect(s.discipline).not.toBe('run'));
});

test('all race types generate', () => {
  for (const race of ['5k','10k','half','marathon','sprint_tri','olympic_tri','half_ironman','hyrox'] as const) {
    for (const level of ['beginner','intermediate','advanced'] as const) {
      const p = buildPlan({ ...base, race, level, availableDays: [0,1,2,3,4,5,6] }, []);
      expect(p.weeks.length).toBeGreaterThan(10);
      p.weeks.flatMap(w => w.sessions).forEach(s => { expect(s.minutes).toBeGreaterThan(0); expect(Number.isFinite(s.minutes)).toBe(true); });
    }
  }
});

test('short timeline and race tomorrow do not crash', () => {
  expect(buildPlan({ ...base, raceDate: addDays(base.planStart, 1) }, []).weeks.length).toBeGreaterThan(0);
  expect(buildPlan({ ...base, raceDate: addDays(base.planStart, 20) }, []).notes.length).toBeGreaterThan(0);
});

test('gear stays within budget and never picks premium', () => {
  const plan = buildPlan(base, []);
  const g = buildGearPlan(base, plan, base.planStart);
  expect(g.total).toBeLessThanOrEqual(200);
  expect(g.picks.find(p => p.item.id === 'run_shoes')!.tier.price).toBe(85);
  expect(g.picks.some(p => p.item.id === 'gels')).toBe(true);
  const tri = { ...base, race: 'half_ironman' as const, budget: 100 };
  const tg = buildGearPlan(tri, buildPlan(tri, []), base.planStart);
  expect(tg.picks.find(p => p.item.id === 'bike')!.tier.price).toBe(0);
});
