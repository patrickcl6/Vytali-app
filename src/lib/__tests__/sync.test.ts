import { expect, test } from '@jest/globals';

import { uuid, type GearEvent, type SessionEvent } from '../../engine/events';
import { eventToRow, gearToRow, goalToRow, rowToEvent, rowToGear, rowToGoal } from '../sync';

test('session events survive the round trip to the database row', () => {
  const e: SessionEvent = { id: uuid(), goalId: uuid(), kind: 'skip', sessionId: 's1', sessionDate: '2026-12-02', reason: 'work', oldMinutes: 42.4, source: 'manual', createdAt: '2026-12-02T08:00:00.000Z' };
  const row = eventToRow(e);
  expect(row).not.toHaveProperty('synced');
  expect(row.old_minutes).toBe(42);
  expect(rowToEvent(row)).toEqual({ ...e, oldMinutes: 42, synced: true });
});

test('gear events and goals map both ways', () => {
  const g: GearEvent = { id: uuid(), goalId: uuid(), itemId: 'run_shoes', action: 'bought', price: 85, createdAt: '2026-12-02T08:00:00.000Z', synced: false };
  expect(rowToGear(gearToRow(g))).toEqual({ ...g, synced: true });
  const goal = { id: uuid(), status: 'active' as const, createdAt: 'a', updatedAt: 'b', profile: { race: 'half', raceDate: '2027-03-21' } as never };
  const row = goalToRow(goal);
  expect(row.race).toBe('half');
  expect(rowToGoal(row)).toEqual({ ...goal, finished: undefined, synced: true });
});
