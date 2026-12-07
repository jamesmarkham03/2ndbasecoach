-- Weigh-in days (offseason weight tracking).
--
-- weigh_in_days  one session: a name, a date and the teams being weighed that day (team_ids).
-- weigh_ins      one player on one day. weight_lb is null until the kid steps on the scale, so a row
--                also means "this player is on today's list" (that's how a kid from another team is added).
--
-- Weight is stored in pounds, one decimal. team_name is copied onto the row so old weigh-ins still
-- show the team the player was on that day, after they move up an age group.
--
-- Deleting a day removes its weigh-ins (the app makes the coach type the day's name first). Players
-- stay protected: player_id is "on delete restrict", so only delete_player() can erase a player
-- who has weigh-in history.

create table public.weigh_in_days (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null default auth.uid() references auth.users (id) on delete restrict,
  name        text not null check (length(trim(name)) > 0),
  held_on     date not null,
  team_ids    uuid[] not null default '{}',
  created_at  timestamptz not null default now()
);
create index weigh_in_days_coach_idx on public.weigh_in_days (coach_id, held_on);

create table public.weigh_ins (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null default auth.uid() references auth.users (id) on delete restrict,
  day_id      uuid not null references public.weigh_in_days (id) on delete cascade,
  player_id   uuid not null references public.players (id) on delete restrict,
  weight_lb   numeric(5, 1) check (weight_lb is null or weight_lb between 20 and 500),
  team_name   text,
  created_at  timestamptz not null default now(),
  unique (day_id, player_id)
);
create index weigh_ins_coach_idx on public.weigh_ins (coach_id);
create index weigh_ins_player_idx on public.weigh_ins (player_id);

-- ---------------------------------------------------------------- access
revoke all on public.weigh_in_days, public.weigh_ins from anon;
grant select, insert, update, delete on public.weigh_in_days, public.weigh_ins to authenticated;

alter table public.weigh_in_days enable row level security;
alter table public.weigh_ins enable row level security;

create policy "coach reads own weigh-in days" on public.weigh_in_days
  for select to authenticated using (coach_id = (select auth.uid()));
create policy "coach adds own weigh-in days" on public.weigh_in_days
  for insert to authenticated with check (coach_id = (select auth.uid()));
create policy "coach edits own weigh-in days" on public.weigh_in_days
  for update to authenticated using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));
create policy "coach deletes own weigh-in days" on public.weigh_in_days
  for delete to authenticated using (coach_id = (select auth.uid()));

-- Inserts and edits also check the day and the player are yours, even if someone knew another coach's ids.
create policy "coach reads own weigh-ins" on public.weigh_ins
  for select to authenticated using (coach_id = (select auth.uid()));
create policy "coach adds own weigh-ins" on public.weigh_ins
  for insert to authenticated with check (
    coach_id = (select auth.uid())
    and exists (select 1 from public.weigh_in_days d where d.id = day_id and d.coach_id = (select auth.uid()))
    and exists (select 1 from public.players p where p.id = player_id and p.coach_id = (select auth.uid()))
  );
create policy "coach edits own weigh-ins" on public.weigh_ins
  for update to authenticated
  using (coach_id = (select auth.uid()))
  with check (
    coach_id = (select auth.uid())
    and exists (select 1 from public.weigh_in_days d where d.id = day_id and d.coach_id = (select auth.uid()))
    and exists (select 1 from public.players p where p.id = player_id and p.coach_id = (select auth.uid()))
  );
create policy "coach deletes own weigh-ins" on public.weigh_ins
  for delete to authenticated using (coach_id = (select auth.uid()));

-- ---------------------------------------------------------------- delete_player
-- Same function as before, plus the player's weigh-ins.
create or replace function public.delete_player(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  removed int;
begin
  if not exists (select 1 from public.players where id = p_id and coach_id = (select auth.uid())) then
    raise exception 'Player not found';
  end if;

  delete from public.lesson_notes
    where lesson_id in (select id from public.lessons where player_id = p_id and coach_id = (select auth.uid()));
  delete from public.lesson_items
    where lesson_id in (select id from public.lessons where player_id = p_id and coach_id = (select auth.uid()));
  delete from public.lessons where player_id = p_id and coach_id = (select auth.uid());
  delete from public.measurements where player_id = p_id and coach_id = (select auth.uid());
  delete from public.testing_entries where player_id = p_id and coach_id = (select auth.uid());
  delete from public.weigh_ins where player_id = p_id and coach_id = (select auth.uid());
  delete from public.players where id = p_id and coach_id = (select auth.uid());

  get diagnostics removed = row_count;
  if removed <> 1 then
    raise exception 'Player was not deleted';
  end if;
end;
$$;

revoke execute on function public.delete_player(uuid) from public, anon;
grant execute on function public.delete_player(uuid) to authenticated;
