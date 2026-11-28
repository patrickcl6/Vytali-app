-- Vytali backend v1
-- One row per user holding their plan inputs and history.
-- Health data (workouts, heart rate, VO2max) deliberately stays on the phone and is NOT stored here.

create table if not exists public.user_state (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  profile     jsonb,                          -- goal, race date, availability, budget, owned gear
  adjustments jsonb not null default '[]',   -- recalibration events (missed, fatigue, sick, injury, busy)
  log         jsonb not null default '{}',   -- manual done/missed per session
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

alter table public.user_state enable row level security;

-- Each user can only see and change their own row.
create policy "own row: select" on public.user_state for select using (auth.uid() = user_id);
create policy "own row: insert" on public.user_state for insert with check (auth.uid() = user_id);
create policy "own row: update" on public.user_state for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.user_state for delete using (auth.uid() = user_id);

-- In-app account deletion (required by Apple). Deletes the auth user; user_state cascades.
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
