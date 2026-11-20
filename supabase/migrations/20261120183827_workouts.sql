-- Gym Decoded – workouts: exercise catalogue, routines, live sessions, sets with e1RM, recovery, statistics.

create type public.workout_session_status as enum ('in_progress', 'paused', 'completed', 'aborted');

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

create table public.muscle_groups (
  code text primary key,
  name_cs text not null,
  sort smallint not null
);

create table public.equipment (
  code text primary key,
  name_cs text not null,
  sort smallint not null
);

insert into public.muscle_groups (code, name_cs, sort) values
  ('legs', 'Nohy', 10),
  ('glutes', 'Hýždě', 20),
  ('calves', 'Lýtka', 30),
  ('chest', 'Hrudník', 40),
  ('back', 'Záda', 50),
  ('shoulders', 'Ramena', 60),
  ('biceps', 'Biceps', 70),
  ('triceps', 'Triceps', 80),
  ('forearms', 'Předloktí', 90),
  ('core', 'Břicho', 100),
  ('full_body', 'Celé tělo', 110),
  ('cardio', 'Kardio', 120);

insert into public.equipment (code, name_cs, sort) values
  ('bodyweight', 'vlastní váha', 10),
  ('barbell', 'velká činka', 20),
  ('dumbbell', 'jednoruční činky', 30),
  ('kettlebell', 'kettlebell', 40),
  ('machine', 'stroj', 50),
  ('cable', 'kladka', 60),
  ('pull_up_bar', 'hrazda', 70),
  ('band', 'odporová guma', 80),
  ('bench', 'lavice', 90),
  ('other', 'jiné', 100);

alter table public.muscle_groups enable row level security;
alter table public.equipment enable row level security;

create policy "Signed-in users can read muscle groups" on public.muscle_groups
  for select to authenticated using (true);
create policy "Signed-in users can read equipment" on public.equipment
  for select to authenticated using (true);

revoke all on public.muscle_groups, public.equipment from anon, authenticated;
grant select on public.muscle_groups, public.equipment to authenticated;

-- ---------------------------------------------------------------------------
-- Exercises: system catalogue (owner_id null) + user-defined exercises
-- ---------------------------------------------------------------------------

create table public.exercises (
  id bigint generated always as identity primary key,
  owner_id uuid default auth.uid() references public.profiles (id) on delete cascade,
  slug text unique,
  name text not null,
  muscle_group text not null references public.muscle_groups (code),
  secondary_muscle_groups text[] not null default '{}',
  equipment text references public.equipment (code),
  met numeric(3, 1) not null default 5.0,
  description text,
  search_text text generated always as (private.normalize_search(name)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_name_length check (char_length(name) between 1 and 80),
  constraint exercises_met check (met between 1 and 20),
  constraint exercises_slug_system_only check (slug is null or owner_id is null)
);

comment on column public.exercises.met is 'Metabolic equivalent used for the estimated energy expenditure (resistance training ≈ 3.5–6).';

create index exercises_owner_id_idx on public.exercises (owner_id) where owner_id is not null;
create index exercises_muscle_group_idx on public.exercises (muscle_group);
create index exercises_equipment_idx on public.exercises (equipment);
create index exercises_search_text_idx on public.exercises using gin (search_text extensions.gin_trgm_ops);

create trigger exercises_set_updated_at before update on public.exercises
  for each row execute function private.set_updated_at();

alter table public.exercises enable row level security;

create policy "Users can read system and own exercises" on public.exercises
  for select to authenticated using (owner_id is null or owner_id = (select auth.uid()));
create policy "Users can create own exercises" on public.exercises
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Users can update own exercises" on public.exercises
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "Users can delete own exercises" on public.exercises
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.exercises from anon, authenticated;
grant select, delete on public.exercises to authenticated;
grant insert (name, muscle_group, secondary_muscle_groups, equipment, met, description) on public.exercises to authenticated;
grant update (name, muscle_group, secondary_muscle_groups, equipment, met, description) on public.exercises to authenticated;

create table public.exercise_favorites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  exercise_id bigint not null references public.exercises (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

create index exercise_favorites_exercise_id_idx on public.exercise_favorites (exercise_id);

alter table public.exercise_favorites enable row level security;

create policy "Owner can read favorites" on public.exercise_favorites
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can add visible exercises to favorites" on public.exercise_favorites
  for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.exercises e where e.id = exercise_id));
create policy "Owner can remove favorites" on public.exercise_favorites
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.exercise_favorites from anon, authenticated;
grant select, insert, delete on public.exercise_favorites to authenticated;

create or replace function public.search_exercises(
  p_query text default null,
  p_muscle_group text default null,
  p_limit integer default 50
)
returns setof public.exercises
language sql
stable
security invoker
set search_path = ''
as $$
  select e.*
  from public.exercises e
  where (p_muscle_group is null or e.muscle_group = p_muscle_group or p_muscle_group = any (e.secondary_muscle_groups))
    and (
      coalesce(btrim(p_query), '') = ''
      or e.search_text like '%' || replace(replace(private.normalize_search(btrim(p_query)), '%', '\%'), '_', '\_') || '%'
    )
  order by (e.owner_id is not null) desc,
           extensions.word_similarity(private.normalize_search(coalesce(p_query, '')), e.search_text) desc,
           e.name
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
$$;

-- ---------------------------------------------------------------------------
-- Routines ("Vlastní sestavy")
-- ---------------------------------------------------------------------------

create table public.workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  recovery_hours smallint,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workouts_name_length check (char_length(name) between 1 and 80),
  constraint workouts_recovery check (recovery_hours between 1 and 336),
  constraint workouts_id_user_key unique (id, user_id)
);

comment on column public.workouts.recovery_hours is 'Per-workout recovery countdown; null = profile_details.default_recovery_hours.';

create index workouts_user_id_idx on public.workouts (user_id, position);

create trigger workouts_set_updated_at before update on public.workouts
  for each row execute function private.set_updated_at();

create table public.workout_exercises (
  id bigint generated always as identity primary key,
  workout_id bigint not null,
  user_id uuid not null default auth.uid(),
  exercise_id bigint not null references public.exercises (id) on delete cascade,
  position smallint not null default 0,
  sets smallint not null default 3,
  rest_seconds smallint not null default 90,
  target_reps smallint,
  target_load_kg numeric(6, 2),
  created_at timestamptz not null default now(),
  constraint workout_exercises_workout_fkey foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete cascade,
  constraint workout_exercises_sets check (sets between 1 and 20),
  constraint workout_exercises_rest check (rest_seconds between 0 and 900),
  constraint workout_exercises_target_reps check (target_reps between 1 and 100),
  constraint workout_exercises_target_load check (target_load_kg between 0 and 1000)
);

create index workout_exercises_workout_idx on public.workout_exercises (workout_id, user_id, position);
create index workout_exercises_exercise_id_idx on public.workout_exercises (exercise_id);

-- ---------------------------------------------------------------------------
-- Live sessions ("Průběh tréninku")
-- ---------------------------------------------------------------------------

create table public.workout_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  workout_id bigint,
  name text not null,
  status public.workout_session_status not null default 'in_progress',
  performed_on date not null,
  started_at timestamptz not null default now(),
  paused_at timestamptz,
  paused_seconds integer not null default 0,
  ended_at timestamptz,
  duration_seconds integer,
  energy_kcal numeric(7, 1),
  body_weight_kg numeric(5, 2),
  created_at timestamptz not null default now(),
  constraint workout_sessions_workout_fkey foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete set null (workout_id),
  constraint workout_sessions_id_user_key unique (id, user_id),
  constraint workout_sessions_paused check (paused_seconds >= 0),
  constraint workout_sessions_pause_state check ((status = 'paused') = (paused_at is not null)),
  constraint workout_sessions_end_state check ((status in ('completed', 'aborted')) = (ended_at is not null))
);

create unique index workout_sessions_one_active_idx on public.workout_sessions (user_id)
  where status in ('in_progress', 'paused');
create index workout_sessions_workout_idx on public.workout_sessions (workout_id, user_id, ended_at desc);
create index workout_sessions_user_day_idx on public.workout_sessions (user_id, performed_on desc);

create table public.workout_session_exercises (
  id bigint generated always as identity primary key,
  session_id bigint not null,
  user_id uuid not null default auth.uid(),
  exercise_id bigint references public.exercises (id) on delete set null,
  name text not null,
  position smallint not null default 0,
  planned_sets smallint not null default 3,
  rest_seconds smallint not null default 90,
  target_reps smallint,
  completed_at timestamptz,
  skipped boolean not null default false,
  constraint workout_session_exercises_session_fkey foreign key (session_id, user_id)
    references public.workout_sessions (id, user_id) on delete cascade,
  constraint workout_session_exercises_id_user_key unique (id, user_id),
  constraint workout_session_exercises_sets check (planned_sets between 1 and 20),
  constraint workout_session_exercises_rest check (rest_seconds between 0 and 900)
);

create index workout_session_exercises_session_idx on public.workout_session_exercises (session_id, user_id, position);
create index workout_session_exercises_exercise_id_idx on public.workout_session_exercises (exercise_id);

create table public.workout_sets (
  id bigint generated always as identity primary key,
  session_exercise_id bigint not null,
  user_id uuid not null default auth.uid(),
  exercise_id bigint references public.exercises (id) on delete set null,
  set_number smallint not null,
  load_kg numeric(6, 2) not null default 0,
  reps smallint not null,
  performed_on date not null,
  completed_at timestamptz not null default now(),
  e1rm_kg numeric generated always as (
    case when load_kg > 0 and reps between 1 and 36 then round(load_kg * 36 / (37 - reps), 2) end
  ) stored,
  constraint workout_sets_session_exercise_fkey foreign key (session_exercise_id, user_id)
    references public.workout_session_exercises (id, user_id) on delete cascade,
  constraint workout_sets_number_key unique (session_exercise_id, set_number),
  constraint workout_sets_set_number check (set_number between 1 and 50),
  constraint workout_sets_load check (load_kg between 0 and 1000),
  constraint workout_sets_reps check (reps between 0 and 200)
);

comment on column public.workout_sets.e1rm_kg is 'Brzycki estimate: load × 36 / (37 − reps); null for bodyweight-only sets or more than 36 reps.';

create index workout_sets_user_exercise_day_idx on public.workout_sets (user_id, exercise_id, performed_on desc);
create index workout_sets_exercise_id_idx on public.workout_sets (exercise_id);

create or replace function private.workout_sets_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  select se.exercise_id, s.performed_on
    into new.exercise_id, new.performed_on
  from public.workout_session_exercises se
  join public.workout_sessions s on s.id = se.session_id
  where se.id = new.session_exercise_id;

  if not found then
    raise exception 'Session exercise % not found', new.session_exercise_id using errcode = 'P0002';
  end if;

  if new.set_number is null then
    select coalesce(max(set_number), 0) + 1 into new.set_number
    from public.workout_sets where session_exercise_id = new.session_exercise_id;
  end if;
  return new;
end
$$;

create trigger workout_sets_before_insert before insert on public.workout_sets
  for each row execute function private.workout_sets_before_insert();

-- ---------------------------------------------------------------------------
-- RLS: routines and sessions are owner-only
-- ---------------------------------------------------------------------------

alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_session_exercises enable row level security;
alter table public.workout_sets enable row level security;

create policy "Owner can read workouts" on public.workouts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create workouts" on public.workouts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update workouts" on public.workouts
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete workouts" on public.workouts
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read workout exercises" on public.workout_exercises
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can add visible exercises to workouts" on public.workout_exercises
  for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.exercises e where e.id = exercise_id));
create policy "Owner can update workout exercises" on public.workout_exercises
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.exercises e where e.id = exercise_id));
create policy "Owner can delete workout exercises" on public.workout_exercises
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read sessions" on public.workout_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create sessions" on public.workout_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update sessions" on public.workout_sessions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete sessions" on public.workout_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read session exercises" on public.workout_session_exercises
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create session exercises" on public.workout_session_exercises
  for insert to authenticated
  with check ((select auth.uid()) = user_id and (exercise_id is null or exists (select 1 from public.exercises e where e.id = exercise_id)));
create policy "Owner can update session exercises" on public.workout_session_exercises
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (exercise_id is null or exists (select 1 from public.exercises e where e.id = exercise_id)));
create policy "Owner can delete session exercises" on public.workout_session_exercises
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read sets" on public.workout_sets
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create sets" on public.workout_sets
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update sets" on public.workout_sets
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete sets" on public.workout_sets
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.workouts, public.workout_exercises, public.workout_sessions,
  public.workout_session_exercises, public.workout_sets from anon, authenticated;
grant select, insert, update, delete on public.workouts, public.workout_exercises to authenticated;
grant select, delete on public.workout_sessions, public.workout_session_exercises, public.workout_sets to authenticated;
-- Session state transitions go through the RPCs below; clients only edit what they logged.
grant insert (workout_id, name, performed_on) on public.workout_sessions to authenticated;
grant update (name) on public.workout_sessions to authenticated;
grant insert (session_id, exercise_id, name, position, planned_sets, rest_seconds, target_reps) on public.workout_session_exercises to authenticated;
grant update (position, planned_sets, rest_seconds, target_reps, completed_at, skipped) on public.workout_session_exercises to authenticated;
grant insert (session_exercise_id, set_number, load_kg, reps) on public.workout_sets to authenticated;
grant update (load_kg, reps) on public.workout_sets to authenticated;

-- ---------------------------------------------------------------------------
-- Session RPCs
-- ---------------------------------------------------------------------------

create or replace function private.session_payload(p_session_id bigint)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select to_jsonb(s) || jsonb_build_object(
    'elapsed_seconds', greatest(0, extract(epoch from (coalesce(s.ended_at, s.paused_at, now()) - s.started_at))::integer - s.paused_seconds),
    'exercises', coalesce((
      select jsonb_agg(to_jsonb(se) || jsonb_build_object(
        'sets', coalesce((
          select jsonb_agg(to_jsonb(ws) order by ws.set_number)
          from public.workout_sets ws where ws.session_exercise_id = se.id
        ), '[]'::jsonb)
      ) order by se.position, se.id)
      from public.workout_session_exercises se where se.session_id = s.id
    ), '[]'::jsonb)
  )
  from public.workout_sessions s
  where s.id = p_session_id
$$;

grant execute on function private.session_payload(bigint) to authenticated;

create or replace function public.start_workout_session(p_workout_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_workout public.workouts;
  v_session_id bigint;
begin
  select * into v_workout from public.workouts where id = p_workout_id;
  if not found then
    raise exception 'Workout % not found', p_workout_id using errcode = 'P0002';
  end if;
  if exists (select 1 from public.workout_sessions where user_id = v_uid and status in ('in_progress', 'paused')) then
    raise exception 'Another workout is already running' using errcode = '23505';
  end if;

  insert into public.workout_sessions (workout_id, name, performed_on)
  values (v_workout.id, v_workout.name, private.user_today(v_uid))
  returning id into v_session_id;

  insert into public.workout_session_exercises (session_id, exercise_id, name, position, planned_sets, rest_seconds, target_reps)
  select v_session_id, we.exercise_id, e.name, we.position, we.sets, we.rest_seconds, we.target_reps
  from public.workout_exercises we
  join public.exercises e on e.id = we.exercise_id
  where we.workout_id = v_workout.id
  order by we.position, we.id;

  return private.session_payload(v_session_id);
end
$$;

create or replace function private.set_session_state(
  p_session_id bigint,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.workout_sessions;
  v_paused integer;
  v_weight numeric;
  v_met numeric;
begin
  select * into v_session from public.workout_sessions
  where id = p_session_id and user_id = v_uid
  for update;
  if not found then
    raise exception 'Session % not found', p_session_id using errcode = 'P0002';
  end if;

  if p_action = 'pause' then
    if v_session.status <> 'in_progress' then
      raise exception 'Only a running workout can be paused' using errcode = '22023';
    end if;
    update public.workout_sessions set status = 'paused', paused_at = now() where id = p_session_id;

  elsif p_action = 'resume' then
    if v_session.status <> 'paused' then
      raise exception 'Only a paused workout can be resumed' using errcode = '22023';
    end if;
    update public.workout_sessions
       set status = 'in_progress',
           paused_seconds = paused_seconds + extract(epoch from (now() - paused_at))::integer,
           paused_at = null
     where id = p_session_id;

  elsif p_action in ('finish', 'abort') then
    if v_session.status not in ('in_progress', 'paused') then
      raise exception 'Workout is already %', v_session.status using errcode = '22023';
    end if;
    v_paused := v_session.paused_seconds
      + case when v_session.paused_at is not null then extract(epoch from (now() - v_session.paused_at))::integer else 0 end;

    select weight_kg into v_weight from public.weight_entries
    where user_id = v_uid order by measured_on desc, measured_at desc limit 1;
    select avg(e.met) into v_met
    from public.workout_session_exercises se join public.exercises e on e.id = se.exercise_id
    where se.session_id = p_session_id;

    update public.workout_sessions
       set status = case p_action when 'finish' then 'completed' else 'aborted' end::public.workout_session_status,
           paused_at = null,
           paused_seconds = v_paused,
           ended_at = now(),
           duration_seconds = greatest(0, extract(epoch from (now() - started_at))::integer - v_paused),
           body_weight_kg = v_weight,
           energy_kcal = round(
             coalesce(v_met, 5) * coalesce(v_weight, 75)
             * greatest(0, extract(epoch from (now() - started_at)) - v_paused) / 3600, 1)
     where id = p_session_id;
  else
    raise exception 'Unknown action %', p_action using errcode = '22023';
  end if;
end
$$;

revoke execute on function private.set_session_state(bigint, text) from public, anon;
grant execute on function private.set_session_state(bigint, text) to authenticated;

create or replace function public.pause_workout_session(p_session_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.set_session_state(p_session_id, 'pause');
  return private.session_payload(p_session_id);
end
$$;

create or replace function public.resume_workout_session(p_session_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.set_session_state(p_session_id, 'resume');
  return private.session_payload(p_session_id);
end
$$;

create or replace function public.finish_workout_session(p_session_id bigint, p_aborted boolean default false)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.set_session_state(p_session_id, case when p_aborted then 'abort' else 'finish' end);
  return private.session_payload(p_session_id);
end
$$;

comment on function public.finish_workout_session(bigint, boolean) is 'Completes (or, with p_aborted, ends early) a workout; computes active duration and MET-based energy.';

create or replace function public.get_active_workout_session()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.session_payload(s.id)
  from public.workout_sessions s
  where s.user_id = (select auth.uid()) and s.status in ('in_progress', 'paused')
  limit 1
$$;

create or replace function public.log_workout_set(
  p_session_exercise_id bigint,
  p_load_kg numeric,
  p_reps integer
)
returns public.workout_sets
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.workout_sets;
begin
  perform private.require_uid();
  if not exists (
    select 1 from public.workout_session_exercises se
    join public.workout_sessions s on s.id = se.session_id
    where se.id = p_session_exercise_id and s.status in ('in_progress', 'paused')
  ) then
    raise exception 'The workout is not running' using errcode = '22023';
  end if;

  insert into public.workout_sets (session_exercise_id, load_kg, reps)
  values (p_session_exercise_id, coalesce(p_load_kg, 0), p_reps)
  returning * into v_row;
  return v_row;
end
$$;

create or replace function public.complete_session_exercise(p_session_exercise_id bigint, p_skipped boolean default false)
returns public.workout_session_exercises
language sql
security invoker
set search_path = ''
as $$
  update public.workout_session_exercises
     set completed_at = now(), skipped = coalesce(p_skipped, false)
   where id = p_session_exercise_id
  returning *
$$;

-- ---------------------------------------------------------------------------
-- Overview, recovery and statistics
-- ---------------------------------------------------------------------------

create or replace function public.get_workouts_overview()
returns table (
  workout_id bigint,
  name text,
  "position" integer,
  exercise_count integer,
  total_sets integer,
  total_rest_seconds integer,
  estimated_duration_seconds integer,
  estimated_energy_kcal numeric,
  recovery_hours integer,
  last_completed_at timestamptz,
  ready_at timestamptz,
  recovery_remaining_seconds integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select
      (select auth.uid()) as uid,
      coalesce((select pd.default_recovery_hours from public.profile_details pd where pd.user_id = (select auth.uid())), 48) as default_recovery,
      coalesce((select we.weight_kg from public.weight_entries we where we.user_id = (select auth.uid())
                order by we.measured_on desc, we.measured_at desc limit 1), 75) as weight_kg
  ),
  plan as (
    select we.workout_id,
           count(*)::integer as exercise_count,
           sum(we.sets)::integer as total_sets,
           sum(we.sets * we.rest_seconds)::integer as total_rest_seconds,
           -- 40 s of work per set plus the planned rest
           sum(we.sets * (40 + we.rest_seconds))::integer as duration_seconds,
           sum(we.sets * (40 + we.rest_seconds) * e.met) / 3600 as met_hours
    from public.workout_exercises we
    join public.exercises e on e.id = we.exercise_id
    where we.user_id = (select auth.uid())
    group by we.workout_id
  ),
  last_done as (
    select s.workout_id, max(s.ended_at) as ended_at
    from public.workout_sessions s
    where s.user_id = (select auth.uid()) and s.status = 'completed' and s.workout_id is not null
    group by s.workout_id
  )
  select
    w.id, w.name, w.position,
    coalesce(p.exercise_count, 0), coalesce(p.total_sets, 0), coalesce(p.total_rest_seconds, 0),
    coalesce(p.duration_seconds, 0),
    round(coalesce(p.met_hours, 0) * me.weight_kg, 0),
    coalesce(w.recovery_hours, me.default_recovery)::integer,
    l.ended_at,
    l.ended_at + make_interval(hours => coalesce(w.recovery_hours, me.default_recovery)),
    greatest(0, extract(epoch from (l.ended_at + make_interval(hours => coalesce(w.recovery_hours, me.default_recovery)) - now())))::integer
  from public.workouts w
  cross join me
  left join plan p on p.workout_id = w.id
  left join last_done l on l.workout_id = w.id
  where w.user_id = me.uid and w.archived_at is null
  order by w.position, w.id
$$;

comment on function public.get_workouts_overview() is 'Routine cards: planned sets, rest, estimated length and energy, and the recovery countdown after the last completed run.';

create or replace function public.get_exercise_last_performance(p_muscle_group text default null)
returns table (
  exercise_id bigint,
  name text,
  muscle_group text,
  equipment text,
  is_custom boolean,
  is_favorite boolean,
  last_performed_on date,
  load_kg numeric,
  reps smallint,
  e1rm_kg numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with last_day as (
    select distinct on (s.exercise_id) s.exercise_id, s.performed_on
    from public.workout_sets s
    where s.user_id = (select auth.uid()) and s.exercise_id is not null
    order by s.exercise_id, s.performed_on desc
  ),
  best as (
    select distinct on (s.exercise_id) s.exercise_id, s.performed_on, s.load_kg, s.reps, s.e1rm_kg
    from public.workout_sets s
    join last_day d on d.exercise_id = s.exercise_id and d.performed_on = s.performed_on
    where s.user_id = (select auth.uid())
    order by s.exercise_id, s.e1rm_kg desc nulls last, s.load_kg desc, s.reps desc
  )
  select e.id, e.name, e.muscle_group, e.equipment, e.owner_id is not null,
         f.exercise_id is not null, b.performed_on, b.load_kg, b.reps, b.e1rm_kg
  from public.exercises e
  left join best b on b.exercise_id = e.id
  left join public.exercise_favorites f on f.exercise_id = e.id and f.user_id = (select auth.uid())
  where (b.exercise_id is not null or f.exercise_id is not null)
    and (p_muscle_group is null or e.muscle_group = p_muscle_group)
  order by (f.exercise_id is not null) desc, b.performed_on desc nulls last, e.name
$$;

comment on function public.get_exercise_last_performance(text) is 'Poslední výkon: best set (by e1RM) of the last training day per exercise, plus favourites.';

create or replace function public.get_exercise_e1rm_history(
  p_exercise_id bigint,
  p_from date default null,
  p_to date default null
)
returns table (day date, load_kg numeric, reps smallint, e1rm_kg numeric, set_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (s.performed_on)
    s.performed_on, s.load_kg, s.reps, s.e1rm_kg,
    (count(*) over (partition by s.performed_on))::integer
  from public.workout_sets s
  where s.user_id = (select auth.uid())
    and s.exercise_id = p_exercise_id
    and (p_from is null or s.performed_on >= p_from)
    and (p_to is null or s.performed_on <= p_to)
  order by s.performed_on, s.e1rm_kg desc nulls last, s.load_kg desc, s.reps desc
$$;

comment on function public.get_exercise_e1rm_history(bigint, date, date) is 'Best set per day (Brzycki e1RM) for the exercise detail chart and history.';

do $$
declare
  v_signature text;
begin
  foreach v_signature in array array[
    'public.search_exercises(text, text, integer)',
    'public.start_workout_session(bigint)',
    'public.pause_workout_session(bigint)',
    'public.resume_workout_session(bigint)',
    'public.finish_workout_session(bigint, boolean)',
    'public.get_active_workout_session()',
    'public.log_workout_set(bigint, numeric, integer)',
    'public.complete_session_exercise(bigint, boolean)',
    'public.get_workouts_overview()',
    'public.get_exercise_last_performance(text)',
    'public.get_exercise_e1rm_history(bigint, date, date)'
  ] loop
    execute format('revoke execute on function %s from public, anon', v_signature);
    execute format('grant execute on function %s to authenticated', v_signature);
  end loop;
end
$$;
