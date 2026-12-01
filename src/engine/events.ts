import type { Adjustment, AdjustmentType, SessionLog } from './types';

/**
 * Append-only history. Every user action on a session or a gear item is an event.
 * Events are never edited or deleted; an "undo" is a new event that cancels earlier ones.
 * The plan's adjustments and the done/skipped log are derived from these events.
 */

export type AdjustReason = 'work' | 'tired' | 'sick' | 'weather' | 'travel' | 'motivation' | 'hurts';

export type SessionEventKind = 'done' | 'skip' | 'move' | 'shorten' | 'undo' | 'period';

export type PeriodType = Exclude<AdjustmentType, 'missed'>;

export interface SessionEvent {
  id: string; // uuid, created on the device so sync is idempotent
  goalId: string;
  kind: SessionEventKind;
  sessionId?: string;
  sessionDate?: string; // YYYY-MM-DD of the session when the event happened
  reason?: AdjustReason;
  oldTime?: string; // ISO
  newTime?: string; // ISO
  oldMinutes?: number;
  newMinutes?: number;
  undoes?: string[]; // ids of events this undo cancels
  period?: { type: PeriodType; date: string; days?: number; note?: string };
  source: 'manual' | 'health';
  activityId?: string; // for source = health
  createdAt: string; // ISO
  synced?: boolean; // local only
}

export type GearAction = 'bought' | 'skipped' | 'already_had' | 'undo';

export interface GearEvent {
  id: string;
  goalId: string;
  itemId: string;
  action: GearAction;
  price?: number;
  undoes?: string[];
  createdAt: string;
  synced?: boolean;
}

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

type Undoable = { id: string; undoes?: string[]; kind?: string; action?: string };

/** Events that are neither undo events themselves nor cancelled by one. */
function active<T extends Undoable>(events: T[]): T[] {
  const undone = new Set(events.flatMap((e) => e.undoes ?? []));
  return events.filter((e) => !undone.has(e.id) && e.kind !== 'undo' && e.action !== 'undo');
}

function byTime<T extends { createdAt: string }>(a: T, b: T) {
  return a.createdAt.localeCompare(b.createdAt);
}

export interface Derived {
  adjustments: Adjustment[];
  log: SessionLog;
  /** sessionId -> activity id that completed it (from Apple Health) */
  healthDone: Record<string, string>;
}

/** Turns the event history of one goal into what the plan engine needs. */
export function deriveFromEvents(events: SessionEvent[], goalId: string): Derived {
  const list = active(events.filter((e) => e.goalId === goalId)).sort(byTime);
  const adjustments: Adjustment[] = [];
  const log: SessionLog = {};
  const healthDone: Record<string, string> = {};

  for (const e of list) {
    if (e.kind === 'period' && e.period) {
      adjustments.push({ id: e.id, type: e.period.type, date: e.period.date, days: e.period.days, note: e.period.note, createdAt: e.createdAt });
      continue;
    }
    if (!e.sessionId) continue;
    if (e.kind === 'done') {
      log[e.sessionId] = 'done';
      if (e.source === 'health' && e.activityId) healthDone[e.sessionId] = e.activityId;
    }
    if (e.kind === 'skip') {
      log[e.sessionId] = 'missed';
      adjustments.push({ id: e.id, type: 'missed', sessionId: e.sessionId, date: e.sessionDate ?? e.createdAt.slice(0, 10), note: e.reason, createdAt: e.createdAt });
    }
  }
  return { adjustments, log, healthDone };
}

/** Active (not undone) events touching one session, newest last. */
export function activeSessionEvents(events: SessionEvent[], goalId: string, sessionId: string): SessionEvent[] {
  return active(events.filter((e) => e.goalId === goalId && e.sessionId === sessionId)).sort(byTime);
}

/** Current gear status per item from gear events. */
export function deriveGear(events: GearEvent[], goalId: string): Record<string, Exclude<GearAction, 'undo'>> {
  const out: Record<string, Exclude<GearAction, 'undo'>> = {};
  for (const e of active(events.filter((x) => x.goalId === goalId)).sort(byTime)) {
    out[e.itemId] = e.action as Exclude<GearAction, 'undo'>;
  }
  return out;
}

export function activeGearEvents(events: GearEvent[], goalId: string, itemId: string): GearEvent[] {
  return active(events.filter((e) => e.goalId === goalId && e.itemId === itemId));
}
