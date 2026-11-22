-- Cardio exercises: timed with a stopwatch or a countdown, optional speed, incline, level, heart rate and distance.
-- Energy is computed on the server from the measured time (see private.cardio_energy).

-- ---------------------------------------------------------------------------
-- Exercise kind
-- ---------------------------------------------------------------------------

alter table public.exercises
  add column kind text not null default 'strength',
  add column cardio_type text,
  add constraint exercises_kind check (kind in ('strength', 'cardio')),
  add constraint exercises_cardio_type check (
    (kind = 'cardio') = (cardio_type is not null) and (cardio_type is null or cardio_type in ('walk_run', 'other'))
  );

comment on column public.exercises.kind is 'strength = sets × reps × load; cardio = one timed block.';
comment on column public.exercises.cardio_type is 'walk_run: energy from speed and incline (ACSM walking/running equations); other: energy from met.';

grant insert (kind, cardio_type) on public.exercises to authenticated;
grant update (kind, cardio_type) on public.exercises to authenticated;

update public.exercises set kind = 'cardio', cardio_type = 'other'
where owner_id is null and slug in ('rowing-machine', 'jump-rope');

insert into public.exercises (owner_id, slug, name, muscle_group, secondary_muscle_groups, equipment, met, kind, cardio_type) values
  (null, 'treadmill', 'Běžecký pás', 'cardio', '{legs}', 'machine', 6.0, 'cardio', 'walk_run'),
  (null, 'outdoor-run', 'Běh venku', 'cardio', '{legs}', 'bodyweight', 9.8, 'cardio', 'walk_run'),
  (null, 'walk', 'Chůze', 'cardio', '{legs}', 'bodyweight', 3.5, 'cardio', 'walk_run'),
  (null, 'stationary-bike', 'Rotoped', 'cardio', '{legs}', 'machine', 6.8, 'cardio', 'other'),
  (null, 'spinning', 'Spinning', 'cardio', '{legs}', 'machine', 8.5, 'cardio', 'other'),
  (null, 'elliptical', 'Eliptický trenažér', 'cardio', '{legs,full_body}', 'machine', 5.0, 'cardio', 'other'),
  (null, 'stair-climber', 'Schodový trenažér', 'cardio', '{legs,glutes}', 'machine', 9.0, 'cardio', 'other')
on conflict (slug) do update set
  name = excluded.name,
  muscle_group = excluded.muscle_group,
  secondary_muscle_groups = excluded.secondary_muscle_groups,
  equipment = excluded.equipment,
  met = excluded.met,
  kind = excluded.kind,
  cardio_type = excluded.cardio_type;

-- ---------------------------------------------------------------------------
-- Routine and session settings for cardio
-- ---------------------------------------------------------------------------

alter table public.workout_exercises
  add column cardio_mode text,
  add column target_duration_seconds integer,
  add column target_speed_kmh numeric(4, 1),
  add column target_incline_pct numeric(4, 1),
  add column target_level smallint,
  add constraint workout_exercises_cardio_mode check (cardio_mode in ('stopwatch', 'timer')),
  add constraint workout_exercises_timer_duration check (cardio_mode is distinct from 'timer' or target_duration_seconds is not null),
  add constraint workout_exercises_target_duration check (target_duration_seconds between 60 and 21600),
  add constraint workout_exercises_target_speed check (target_speed_kmh between 0.1 and 80),
  add constraint workout_exercises_target_incline check (target_incline_pct between 0 and 40),
  add constraint workout_exercises_target_level check (target_level between 1 and 50);

comment on column public.workout_exercises.cardio_mode is 'Cardio only: stopwatch counts up, timer counts down from target_duration_seconds.';

alter table public.workout_session_exercises
  add column kind text not null default 'strength',
  add column cardio_type text,
  add column cardio_mode text,
  add column target_duration_seconds integer,
  add column target_speed_kmh numeric(4, 1),
  add column target_incline_pct numeric(4, 1),
  add column target_level smallint,
  add constraint workout_session_exercises_kind check (kind in ('strength', 'cardio')),
  add constraint workout_session_exercises_cardio_mode check (cardio_mode in ('stopwatch', 'timer'));

comment on column public.workout_session_exercises.kind is 'Snapshot of exercises.kind when the session started.';

-- start_workout_session runs as the user and copies the cardio settings into the snapshot.
grant insert (kind, cardio_type, cardio_mode, target_duration_seconds, target_speed_kmh, target_incline_pct, target_level)
  on public.workout_session_exercises to authenticated;

-- ---------------------------------------------------------------------------
-- Energy of a cardio block
-- ---------------------------------------------------------------------------

-- Priority: average heart rate (Keytel et al. 2005; needs sex, age and weight), then speed and incline for
-- walking/running (ACSM metabolic equations), then the exercise MET. METs are converted with the individual
-- resting rate (Mifflin-St Jeor) when sex, age, height and weight are known, otherwise 1 kcal/kg/h.
-- Sex, age and height are used only with the personalization consent, like suggest_nutrition_targets.
create or replace function private.cardio_energy(
  p_user_id uuid,
  p_met numeric,
  p_cardio_type text,
  p_duration_seconds integer,
  p_speed_kmh numeric,
  p_incline_pct numeric,
  p_avg_heart_rate integer,
  p_distance_km numeric,
  out energy_kcal numeric,
  out method text,
  out distance_km numeric
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_details public.profile_details;
  v_weight numeric;
  v_sex public.sex;
  v_age integer;
  v_height numeric;
  v_minutes numeric := greatest(coalesce(p_duration_seconds, 0), 0) / 60.0;
  v_speed numeric := p_speed_kmh;
  v_per_minute numeric;
  v_met numeric;
  v_meters_per_minute numeric;
  v_grade numeric;
begin
  select * into v_details from public.profile_details where user_id = p_user_id;
  select w.weight_kg into v_weight from public.weight_entries w
  where w.user_id = p_user_id order by w.measured_on desc, w.measured_at desc limit 1;
  if coalesce(v_details.personalization_consent, false) then
    v_sex := v_details.sex;
    v_height := v_details.height_cm;
    v_age := private.current_age(v_details.age_years, v_details.age_recorded_on);
  end if;

  distance_km := coalesce(p_distance_km, case when p_speed_kmh is not null then round(p_speed_kmh * v_minutes / 60, 2) end);
  if v_speed is null and p_distance_km > 0 and v_minutes > 0 then
    v_speed := p_distance_km / (v_minutes / 60);
  end if;

  if p_avg_heart_rate is not null and v_sex is not null and v_age is not null and v_weight is not null then
    v_per_minute := case v_sex
      when 'male' then -55.0969 + 0.6309 * p_avg_heart_rate + 0.1988 * v_weight + 0.2017 * v_age
      else -20.4022 + 0.4472 * p_avg_heart_rate - 0.1263 * v_weight + 0.074 * v_age
    end / 4.184;
    if v_per_minute > 0 then
      energy_kcal := round(v_per_minute * v_minutes, 1);
      method := 'heart_rate';
      return;
    end if;
  end if;

  if p_cardio_type = 'walk_run' and v_speed > 0 then
    v_meters_per_minute := v_speed * 1000 / 60;
    v_grade := coalesce(p_incline_pct, 0) / 100;
    v_met := (case when v_speed < 8
      then 0.1 * v_meters_per_minute + 1.8 * v_meters_per_minute * v_grade
      else 0.2 * v_meters_per_minute + 0.9 * v_meters_per_minute * v_grade
    end + 3.5) / 3.5;
    method := 'speed';
  else
    v_met := coalesce(p_met, 5);
    method := 'met';
  end if;

  v_per_minute := case
    when v_sex is not null and v_age is not null and v_height is not null and v_weight is not null
      then (10 * v_weight + 6.25 * v_height - 5 * v_age + case v_sex when 'male' then 5 else -161 end) / 1440
    else coalesce(v_weight, 75) / 60
  end;
  energy_kcal := round(v_met * v_per_minute * v_minutes, 1);
end
$$;

revoke execute on function private.cardio_energy(uuid, numeric, text, integer, numeric, numeric, integer, numeric) from public, anon;
grant execute on function private.cardio_energy(uuid, numeric, text, integer, numeric, numeric, integer, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Cardio results (one per session exercise)
-- ---------------------------------------------------------------------------

create table public.workout_cardio_entries (
  id bigint generated always as identity primary key,
  session_exercise_id bigint not null,
  user_id uuid not null default auth.uid(),
  exercise_id bigint references public.exercises (id) on delete set null,
  performed_on date not null,
  duration_seconds integer not null,
  speed_kmh numeric(4, 1),
  incline_pct numeric(4, 1),
  level smallint,
  avg_heart_rate smallint,
  distance_km numeric(6, 2),
  energy_kcal numeric(7, 1) not null,
  energy_method text not null,
  completed_at timestamptz not null default now(),
  constraint workout_cardio_entries_session_exercise_fkey foreign key (session_exercise_id, user_id)
    references public.workout_session_exercises (id, user_id) on delete cascade,
  constraint workout_cardio_entries_session_exercise_key unique (session_exercise_id),
  constraint workout_cardio_entries_duration check (duration_seconds between 1 and 86400),
  constraint workout_cardio_entries_speed check (speed_kmh between 0.1 and 80),
  constraint workout_cardio_entries_incline check (incline_pct between 0 and 40),
  constraint workout_cardio_entries_level check (level between 1 and 50),
  constraint workout_cardio_entries_heart_rate check (avg_heart_rate between 30 and 240),
  constraint workout_cardio_entries_distance check (distance_km between 0 and 500),
  constraint workout_cardio_entries_energy check (energy_kcal >= 0),
  constraint workout_cardio_entries_method check (energy_method in ('heart_rate', 'speed', 'met'))
);

comment on column public.workout_cardio_entries.energy_method is 'heart_rate (Keytel), speed (ACSM walking/running) or met (exercise MET).';

create index workout_cardio_entries_user_exercise_day_idx on public.workout_cardio_entries (user_id, exercise_id, performed_on desc);
create index workout_cardio_entries_exercise_id_idx on public.workout_cardio_entries (exercise_id);

create or replace function private.workout_cardio_entries_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind text;
  v_cardio_type text;
  v_met numeric;
  v_energy record;
begin
  select se.exercise_id, s.performed_on, se.kind, se.cardio_type, e.met
    into new.exercise_id, new.performed_on, v_kind, v_cardio_type, v_met
  from public.workout_session_exercises se
  join public.workout_sessions s on s.id = se.session_id
  left join public.exercises e on e.id = se.exercise_id
  where se.id = new.session_exercise_id;

  if not found then
    raise exception 'Session exercise % not found', new.session_exercise_id using errcode = 'P0002';
  end if;
  if v_kind <> 'cardio' then
    raise exception 'Exercise % is not a cardio exercise', new.session_exercise_id using errcode = '22023';
  end if;

  select * into v_energy from private.cardio_energy(new.user_id, v_met, v_cardio_type, new.duration_seconds,
    new.speed_kmh, new.incline_pct, new.avg_heart_rate, new.distance_km);
  new.energy_kcal := v_energy.energy_kcal;
  new.energy_method := v_energy.method;
  new.distance_km := v_energy.distance_km;
  return new;
end
$$;

create trigger workout_cardio_entries_before_insert before insert on public.workout_cardio_entries
  for each row execute function private.workout_cardio_entries_before_insert();

alter table public.workout_cardio_entries enable row level security;

create policy "Owner can read cardio entries" on public.workout_cardio_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create cardio entries" on public.workout_cardio_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can delete cardio entries" on public.workout_cardio_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.workout_cardio_entries from anon, authenticated;
grant select, delete on public.workout_cardio_entries to authenticated;
grant insert (session_exercise_id, duration_seconds, speed_kmh, incline_pct, level, avg_heart_rate, distance_km)
  on public.workout_cardio_entries to authenticated;

create or replace function public.log_cardio(
  p_session_exercise_id bigint,
  p_duration_seconds integer,
  p_speed_kmh numeric default null,
  p_incline_pct numeric default null,
  p_level integer default null,
  p_avg_heart_rate integer default null,
  p_distance_km numeric default null
)
returns public.workout_cardio_entries
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row public.workout_cardio_entries;
begin
  perform private.require_uid();
  if not exists (
    select 1 from public.workout_session_exercises se
    join public.workout_sessions s on s.id = se.session_id
    where se.id = p_session_exercise_id and s.status in ('in_progress', 'paused')
  ) then
    raise exception 'The workout is not running' using errcode = '22023';
  end if;

  -- Replacing the entry keeps retries idempotent and lets the user re-save a corrected block.
  delete from public.workout_cardio_entries where session_exercise_id = p_session_exercise_id;
  insert into public.workout_cardio_entries (session_exercise_id, duration_seconds, speed_kmh, incline_pct, level, avg_heart_rate, distance_km)
  values (p_session_exercise_id, p_duration_seconds, p_speed_kmh, p_incline_pct, p_level, p_avg_heart_rate, p_distance_km)
  returning * into v_row;

  update public.workout_session_exercises
     set completed_at = coalesce(completed_at, now()), skipped = false
   where id = p_session_exercise_id;
  return v_row;
end
$$;

comment on function public.log_cardio(bigint, integer, numeric, numeric, integer, integer, numeric) is
  'Saves the measured cardio block of a running session (replacing a previous one), computes distance and energy, and completes the exercise.';

revoke execute on function public.log_cardio(bigint, integer, numeric, numeric, integer, integer, numeric) from public, anon;
grant execute on function public.log_cardio(bigint, integer, numeric, numeric, integer, integer, numeric) to authenticated;

-- Sets belong to strength exercises only.
create or replace function public.log_workout_set(
  p_session_exercise_id bigint,
  p_load_kg numeric,
  p_reps integer,
  p_set_number integer default null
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
  if exists (select 1 from public.workout_session_exercises where id = p_session_exercise_id and kind = 'cardio') then
    raise exception 'Cardio is logged with log_cardio' using errcode = '22023';
  end if;

  if p_set_number is not null then
    update public.workout_sets
       set load_kg = coalesce(p_load_kg, 0), reps = p_reps
     where session_exercise_id = p_session_exercise_id and set_number = p_set_number
    returning * into v_row;
    if found then
      return v_row;
    end if;
  end if;

  insert into public.workout_sets (session_exercise_id, set_number, load_kg, reps)
  values (p_session_exercise_id, p_set_number, coalesce(p_load_kg, 0), p_reps)
  returning * into v_row;
  return v_row;
end
$$;

-- ---------------------------------------------------------------------------
-- Routines, sessions and overview with cardio
-- ---------------------------------------------------------------------------

create or replace function public.save_workout(
  p_workout_id bigint,
  p_name text,
  p_exercises jsonb,
  p_client_request_id uuid default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_id bigint := p_workout_id;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'Name must have 1-80 characters' using errcode = '22023';
  end if;
  if jsonb_typeof(p_exercises) is distinct from 'array' or jsonb_array_length(p_exercises) > 40 then
    raise exception 'p_exercises must be an array of at most 40 items' using errcode = '22023';
  end if;

  if v_id is null then
    if p_client_request_id is not null then
      select id into v_id from public.workouts where user_id = v_uid and client_request_id = p_client_request_id;
      if found then
        return v_id;
      end if;
    end if;
    insert into public.workouts (name, client_request_id, position)
    values (btrim(p_name), p_client_request_id,
            coalesce((select max(position) + 1 from public.workouts where user_id = v_uid), 0))
    returning id into v_id;
  else
    update public.workouts set name = btrim(p_name) where id = v_id and user_id = v_uid;
    if not found then
      raise exception 'Workout % not found', v_id using errcode = 'P0002';
    end if;
    delete from public.workout_exercises where workout_id = v_id and user_id = v_uid;
  end if;

  -- The left join keeps unknown exercise ids in the insert, so the RLS check still rejects them.
  insert into public.workout_exercises (workout_id, exercise_id, position, sets, rest_seconds,
    cardio_mode, target_duration_seconds, target_speed_kmh, target_incline_pct, target_level)
  select v_id, (x ->> 'exercise_id')::bigint, (ord - 1)::smallint,
         case when e.kind = 'cardio' then 1 else coalesce((x ->> 'sets')::smallint, 3) end,
         case when e.kind = 'cardio' then 0 else coalesce((x ->> 'rest_seconds')::smallint, 90) end,
         case when e.kind = 'cardio' then coalesce(x ->> 'cardio_mode', 'stopwatch') end,
         case when e.kind = 'cardio' then (x ->> 'target_duration_seconds')::integer end,
         case when e.kind = 'cardio' then (x ->> 'target_speed_kmh')::numeric end,
         case when e.kind = 'cardio' then (x ->> 'target_incline_pct')::numeric end,
         case when e.kind = 'cardio' then (x ->> 'target_level')::smallint end
  from jsonb_array_elements(p_exercises) with ordinality as t (x, ord)
  left join public.exercises e on e.id = (x ->> 'exercise_id')::bigint;

  return v_id;
end
$$;

comment on function public.save_workout(bigint, text, jsonb, uuid) is
  'Creates or replaces a routine in one transaction. p_exercises in display order: strength {exercise_id, sets, rest_seconds}, '
  'cardio {exercise_id, cardio_mode, target_duration_seconds, target_speed_kmh, target_incline_pct, target_level}. '
  'Running sessions keep their own snapshot.';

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
        ), '[]'::jsonb),
        'cardio', (select to_jsonb(c) from public.workout_cardio_entries c where c.session_exercise_id = se.id)
      ) order by se.position, se.id)
      from public.workout_session_exercises se where se.session_id = s.id
    ), '[]'::jsonb)
  )
  from public.workout_sessions s
  where s.id = p_session_id
$$;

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

  insert into public.workout_session_exercises (session_id, exercise_id, name, position, planned_sets, rest_seconds, target_reps,
    kind, cardio_type, cardio_mode, target_duration_seconds, target_speed_kmh, target_incline_pct, target_level)
  select v_session_id, we.exercise_id, e.name, we.position, we.sets, we.rest_seconds, we.target_reps,
         e.kind, e.cardio_type,
         case when e.kind = 'cardio' then coalesce(we.cardio_mode, 'stopwatch') end,
         we.target_duration_seconds, we.target_speed_kmh, we.target_incline_pct, we.target_level
  from public.workout_exercises we
  join public.exercises e on e.id = we.exercise_id
  where we.workout_id = v_workout.id
  order by we.position, we.id;

  return private.session_payload(v_session_id);
end
$$;

-- Session energy = measured cardio blocks + strength MET over the rest of the active time.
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
  v_active numeric;
  v_cardio_seconds numeric;
  v_cardio_kcal numeric;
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
    v_active := greatest(0, extract(epoch from (now() - v_session.started_at)) - v_paused);

    select weight_kg into v_weight from public.weight_entries
    where user_id = v_uid order by measured_on desc, measured_at desc limit 1;
    select avg(e.met) into v_met
    from public.workout_session_exercises se join public.exercises e on e.id = se.exercise_id
    where se.session_id = p_session_id and se.kind = 'strength';
    select coalesce(sum(c.duration_seconds), 0), coalesce(sum(c.energy_kcal), 0) into v_cardio_seconds, v_cardio_kcal
    from public.workout_cardio_entries c
    join public.workout_session_exercises se on se.id = c.session_exercise_id
    where se.session_id = p_session_id;

    update public.workout_sessions
       set status = case p_action when 'finish' then 'completed' else 'aborted' end::public.workout_session_status,
           paused_at = null,
           paused_seconds = v_paused,
           ended_at = now(),
           duration_seconds = v_active::integer,
           body_weight_kg = v_weight,
           energy_kcal = round(
             v_cardio_kcal
             + case when v_met is null and v_cardio_seconds > 0 then 0
                    else coalesce(v_met, 5) * coalesce(v_weight, 75) * greatest(0, v_active - v_cardio_seconds) / 3600 end, 1)
     where id = p_session_id;
  else
    raise exception 'Unknown action %', p_action using errcode = '22023';
  end if;
end
$$;

create or replace function public.get_workouts_overview()
returns table (
  workout_id bigint,
  name text,
  "position" integer,
  is_favorite boolean,
  recovery_override boolean,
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
      coalesce((select pd.default_recovery_hours from public.profile_details pd where pd.user_id = (select auth.uid())), 72) as default_recovery,
      coalesce((select we.weight_kg from public.weight_entries we where we.user_id = (select auth.uid())
                order by we.measured_on desc, we.measured_at desc limit 1), 75) as weight_kg
  ),
  plan as (
    -- Strength: 40 s of work per set plus the planned rest. Cardio: the target time, 20 min without one.
    select we.workout_id,
           count(*)::integer as exercise_count,
           coalesce(sum(we.sets) filter (where e.kind = 'strength'), 0)::integer as total_sets,
           coalesce(sum(we.sets * we.rest_seconds) filter (where e.kind = 'strength'), 0)::integer as total_rest_seconds,
           sum(case when e.kind = 'cardio' then coalesce(we.target_duration_seconds, 1200)
                    else we.sets * (40 + we.rest_seconds) end)::integer as duration_seconds,
           coalesce(sum(we.sets * (40 + we.rest_seconds) * e.met) filter (where e.kind = 'strength'), 0) / 3600 as met_hours,
           coalesce(sum((private.cardio_energy(me.uid, e.met, e.cardio_type, coalesce(we.target_duration_seconds, 1200),
             we.target_speed_kmh, we.target_incline_pct, null, null)).energy_kcal) filter (where e.kind = 'cardio'), 0) as cardio_kcal
    from public.workout_exercises we
    join public.exercises e on e.id = we.exercise_id
    cross join me
    where we.user_id = me.uid
    group by we.workout_id
  ),
  last_done as (
    select s.workout_id, max(s.ended_at) as ended_at
    from public.workout_sessions s
    where s.user_id = (select auth.uid()) and s.status = 'completed' and s.workout_id is not null
    group by s.workout_id
  )
  select
    w.id, w.name, w.position, w.is_favorite, w.recovery_hours is not null,
    coalesce(p.exercise_count, 0), coalesce(p.total_sets, 0), coalesce(p.total_rest_seconds, 0),
    coalesce(p.duration_seconds, 0),
    round(coalesce(p.met_hours, 0) * me.weight_kg + coalesce(p.cardio_kcal, 0), 0),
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
