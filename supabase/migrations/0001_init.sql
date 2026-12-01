-- Vytali backend v1
-- Goals (plan inputs) + an append-only history of everything users do.
-- The training plan itself is rebuilt on the device from the goal + history (same inputs -> same plan),
-- so sessions are not stored row by row; a snapshot is kept when a goal is created, for analytics.
-- Health data (workouts, heart rate, VO2max, weight from Apple Health) is NOT stored here. It stays on the phone.


-- ---------- goals ----------
create table public.goals (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status      text not null default 'active' check (status in ('active', 'finished', 'ended')),
  race        text not null,
  race_name   text,
  race_date   date not null,
  inputs      jsonb not null,          -- full goal inputs: level, availability, budget, owned gear, ...
  finished    boolean,                 -- "Did you finish?" (north-star metric)
  created_at  timestamptz not null,
  updated_at  timestamptz not null
);
create index goals_user_idx on public.goals (user_id, updated_at desc);

-- ---------- session events (append-only) ----------
create table public.session_events (
  id            uuid primary key,      -- generated on the device, so retries never duplicate
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id       uuid not null references public.goals (id) on delete cascade,
  kind          text not null check (kind in ('done', 'skip', 'move', 'shorten', 'undo', 'period')),
  session_id    text,
  session_date  date,
  reason        text check (reason in ('work', 'tired', 'sick', 'weather', 'travel', 'motivation', 'hurts')),
  old_time      timestamptz,
  new_time      timestamptz,
  old_minutes   integer,
  new_minutes   integer,
  undoes        uuid[],                -- an undo cancels earlier events instead of deleting them
  period        jsonb,                 -- multi-day changes: fatigue / sick / injury / busy
  source        text not null default 'manual' check (source in ('manual', 'health')),
  activity_id   text,                  -- id of the Apple Health workout (no health values stored)
  created_at    timestamptz not null,  -- when it happened on the device
  received_at   timestamptz not null default now()
);
create index session_events_goal_idx on public.session_events (goal_id, created_at);
create index session_events_user_idx on public.session_events (user_id, created_at);

-- ---------- gear checklist events (append-only) ----------
create table public.gear_events (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id     uuid not null references public.goals (id) on delete cascade,
  item_id     text not null,
  action      text not null check (action in ('bought', 'skipped', 'already_had', 'undo')),
  price       numeric,
  undoes      uuid[],
  created_at  timestamptz not null,
  received_at timestamptz not null default now()
);
create index gear_events_goal_idx on public.gear_events (goal_id, created_at);

-- ---------- plan snapshots (analytics) ----------
create table public.plan_snapshots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id     uuid not null references public.goals (id) on delete cascade,
  plan        jsonb not null,
  created_at  timestamptz not null default now()
);

-- ---------- security ----------
alter table public.goals          enable row level security;
alter table public.session_events enable row level security;
alter table public.gear_events    enable row level security;
alter table public.plan_snapshots enable row level security;

-- goals: users read, create and update their own goals (no deletes; goals end with a status).
create policy "goals: select own" on public.goals for select using (auth.uid() = user_id);
create policy "goals: insert own" on public.goals for insert with check (auth.uid() = user_id);
create policy "goals: update own" on public.goals for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- events + snapshots: read and append only. No update or delete policy exists, so rows can never change.
create policy "session_events: select own" on public.session_events for select using (auth.uid() = user_id);
create policy "session_events: insert own" on public.session_events for insert
  with check (auth.uid() = user_id and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));
create policy "gear_events: select own" on public.gear_events for select using (auth.uid() = user_id);
create policy "gear_events: insert own" on public.gear_events for insert
  with check (auth.uid() = user_id and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));
create policy "plan_snapshots: select own" on public.plan_snapshots for select using (auth.uid() = user_id);
create policy "plan_snapshots: insert own" on public.plan_snapshots for insert
  with check (auth.uid() = user_id and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));

revoke update, delete on public.session_events, public.gear_events, public.plan_snapshots from anon, authenticated;
revoke delete on public.goals from anon, authenticated;

-- ---------- account deletion ----------
-- Apple and GDPR require that a user can delete their account and data.
-- This is the only path that removes rows: deleting the auth user cascades to everything above.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
