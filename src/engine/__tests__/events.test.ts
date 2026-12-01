import { expect, test } from '@jest/globals';

import { activeSessionEvents, deriveFromEvents, deriveGear, uuid, type GearEvent, type SessionEvent } from '../events';

const ev = (o: Partial<SessionEvent>): SessionEvent => ({ id: uuid(), goalId: 'g1', kind: 'done', source: 'manual', createdAt: new Date().toISOString(), ...o });

test('uuid shape', () => {
  expect(uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('done and skip become log + adjustments; other goals ignored', () => {
  const events = [
    ev({ kind: 'done', sessionId: 's1', createdAt: '2026-12-01T10:00:00Z' }),
    ev({ kind: 'skip', sessionId: 's2', sessionDate: '2026-12-02', reason: 'work', createdAt: '2026-12-02T10:00:00Z' }),
    ev({ kind: 'period', period: { type: 'fatigue', date: '2026-12-03', days: 3 }, createdAt: '2026-12-03T10:00:00Z' }),
    ev({ goalId: 'other', kind: 'done', sessionId: 's9' }),
  ];
  const d = deriveFromEvents(events, 'g1');
  expect(d.log).toEqual({ s1: 'done', s2: 'missed' });
  expect(d.adjustments.map((a) => a.type)).toEqual(['missed', 'fatigue']);
  expect(d.adjustments[0].sessionId).toBe('s2');
});

test('undo cancels without deleting history', () => {
  const done = ev({ kind: 'done', sessionId: 's1', createdAt: '2026-12-01T10:00:00Z' });
  const undo = ev({ kind: 'undo', sessionId: 's1', undoes: [done.id], createdAt: '2026-12-01T11:00:00Z' });
  const events = [done, undo];
  expect(deriveFromEvents(events, 'g1').log).toEqual({});
  expect(events).toHaveLength(2);
  expect(activeSessionEvents(events, 'g1', 's1')).toHaveLength(0);
});

test('health-completed sessions remember their activity', () => {
  const d = deriveFromEvents([ev({ kind: 'done', sessionId: 's1', source: 'health', activityId: 'a1' })], 'g1');
  expect(d.healthDone).toEqual({ s1: 'a1' });
});

test('gear status follows the latest active event', () => {
  const g = (o: Partial<GearEvent>): GearEvent => ({ id: uuid(), goalId: 'g1', itemId: 'run_shoes', action: 'bought', createdAt: new Date().toISOString(), ...o });
  const bought = g({ createdAt: '2026-12-01T10:00:00Z' });
  expect(deriveGear([bought], 'g1')).toEqual({ run_shoes: 'bought' });
  const undo = g({ action: 'undo', undoes: [bought.id], createdAt: '2026-12-01T11:00:00Z' });
  expect(deriveGear([bought, undo], 'g1')).toEqual({});
});
