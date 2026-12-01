import type { SupabaseClient } from '@supabase/supabase-js';

import type { GearEvent, SessionEvent } from '../engine/events';
import type { Goal } from '../state/store';

// ---- row mapping (database uses snake_case; "synced" is local-only) ----

export function goalToRow(g: Goal) {
  return {
    id: g.id,
    status: g.status,
    race: g.profile.race,
    race_name: g.profile.raceName ?? null,
    race_date: g.profile.raceDate,
    inputs: g.profile,
    finished: g.finished ?? null,
    created_at: g.createdAt,
    updated_at: g.updatedAt,
  };
}

type GoalRow = ReturnType<typeof goalToRow>;

export function rowToGoal(r: GoalRow): Goal {
  return {
    id: r.id,
    status: r.status,
    profile: r.inputs,
    finished: r.finished ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    synced: true,
  };
}

export function eventToRow(e: SessionEvent) {
  return {
    id: e.id,
    goal_id: e.goalId,
    kind: e.kind,
    session_id: e.sessionId ?? null,
    session_date: e.sessionDate ?? null,
    reason: e.reason ?? null,
    old_time: e.oldTime ?? null,
    new_time: e.newTime ?? null,
    old_minutes: e.oldMinutes != null ? Math.round(e.oldMinutes) : null,
    new_minutes: e.newMinutes != null ? Math.round(e.newMinutes) : null,
    undoes: e.undoes ?? null,
    period: e.period ?? null,
    source: e.source,
    activity_id: e.activityId ?? null,
    created_at: e.createdAt,
  };
}

type EventRow = ReturnType<typeof eventToRow>;

const u = <T,>(v: T | null): T | undefined => (v === null ? undefined : v);

export function rowToEvent(r: EventRow): SessionEvent {
  return {
    id: r.id,
    goalId: r.goal_id,
    kind: r.kind,
    sessionId: u(r.session_id),
    sessionDate: u(r.session_date),
    reason: u(r.reason),
    oldTime: u(r.old_time),
    newTime: u(r.new_time),
    oldMinutes: u(r.old_minutes),
    newMinutes: u(r.new_minutes),
    undoes: u(r.undoes),
    period: u(r.period),
    source: r.source,
    activityId: u(r.activity_id),
    createdAt: r.created_at,
    synced: true,
  };
}

export function gearToRow(e: GearEvent) {
  return {
    id: e.id,
    goal_id: e.goalId,
    item_id: e.itemId,
    action: e.action,
    price: e.price ?? null,
    undoes: e.undoes ?? null,
    created_at: e.createdAt,
  };
}

type GearRow = ReturnType<typeof gearToRow>;

export function rowToGear(r: GearRow): GearEvent {
  return {
    id: r.id,
    goalId: r.goal_id,
    itemId: r.item_id,
    action: r.action,
    price: u(r.price),
    undoes: u(r.undoes),
    createdAt: r.created_at,
    synced: true,
  };
}

// ---- remote I/O ----

const PAGE = 1000;

async function selectAll<T>(client: SupabaseClient, table: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client.from(table).select('*').order(order).range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

export async function pullAll(client: SupabaseClient) {
  const [goals, events, gear] = await Promise.all([
    selectAll<GoalRow>(client, 'goals', 'updated_at'),
    selectAll<EventRow>(client, 'session_events', 'created_at'),
    selectAll<GearRow>(client, 'gear_events', 'created_at'),
  ]);
  return { goals: goals.map(rowToGoal), events: events.map(rowToEvent), gearEvents: gear.map(rowToGear) };
}

export async function pushGoals(client: SupabaseClient, goals: Goal[]) {
  if (!goals.length) return;
  const { error } = await client.from('goals').upsert(goals.map(goalToRow));
  if (error) throw error;
}

/** Append-only: existing ids are ignored, never overwritten. */
export async function pushEvents(client: SupabaseClient, events: SessionEvent[], gear: GearEvent[]) {
  if (events.length) {
    const { error } = await client.from('session_events').upsert(events.map(eventToRow), { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
  }
  if (gear.length) {
    const { error } = await client.from('gear_events').upsert(gear.map(gearToRow), { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
  }
}

export async function pushSnapshot(client: SupabaseClient, goalId: string, plan: unknown) {
  const { error } = await client.from('plan_snapshots').insert({ goal_id: goalId, plan });
  if (error) throw error;
}
