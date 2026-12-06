-- Sets and cardio blocks can be added only to a running session, also by a direct table insert (ADR 001),
-- and a retried routine creation applies the latest plan instead of returning the first one unchanged.

create or replace function private.require_running_session_exercise(p_session_exercise_id bigint)
returns text
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_kind text;
begin
  select se.kind into v_kind
  from public.workout_session_exercises se
  join public.workout_sessions s on s.id = se.session_id
  where se.id = p_session_exercise_id and s.status in ('in_progress', 'paused');
  if not found then
    raise exception 'The workout is not running' using errcode = '22023';
  end if;
  return v_kind;
end
$$;

comment on function private.require_running_session_exercise(bigint) is
  'Returns the kind of a session exercise of the caller''s running or paused session; raises 22023 otherwise.';

revoke execute on function private.require_running_session_exercise(bigint) from public, anon;
grant execute on function private.require_running_session_exercise(bigint) to authenticated;

create or replace function private.workout_sets_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if private.require_running_session_exercise(new.session_exercise_id) = 'cardio' then
    raise exception 'Cardio is logged with log_cardio' using errcode = '22023';
  end if;

  select se.exercise_id, s.performed_on
    into new.exercise_id, new.performed_on
  from public.workout_session_exercises se
  join public.workout_sessions s on s.id = se.session_id
  where se.id = new.session_exercise_id;

  if new.set_number is null then
    select coalesce(max(set_number), 0) + 1 into new.set_number
    from public.workout_sets where session_exercise_id = new.session_exercise_id;
  end if;
  return new;
end
$$;

create or replace function private.workout_cardio_entries_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cardio_type text;
  v_met numeric;
  v_energy record;
begin
  if private.require_running_session_exercise(new.session_exercise_id) <> 'cardio' then
    raise exception 'Exercise % is not a cardio exercise', new.session_exercise_id using errcode = '22023';
  end if;

  select se.exercise_id, s.performed_on, se.cardio_type, e.met
    into new.exercise_id, new.performed_on, v_cardio_type, v_met
  from public.workout_session_exercises se
  join public.workout_sessions s on s.id = se.session_id
  left join public.exercises e on e.id = se.exercise_id
  where se.id = new.session_exercise_id;

  select * into v_energy from private.cardio_energy(new.user_id, v_met, v_cardio_type, new.duration_seconds,
    new.speed_kmh, new.incline_pct, new.avg_heart_rate, new.distance_km);
  new.energy_kcal := v_energy.energy_kcal;
  new.energy_method := v_energy.method;
  new.distance_km := v_energy.distance_km;
  return new;
end
$$;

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
  -- Checked before the delete so that a stopped session keeps its block.
  perform private.require_running_session_exercise(p_session_exercise_id);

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
  -- The insert trigger checks this too; the update branch below needs it as well.
  if private.require_running_session_exercise(p_session_exercise_id) = 'cardio' then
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

  -- A retried creation updates the routine it already created.
  if v_id is null and p_client_request_id is not null then
    select id into v_id from public.workouts where user_id = v_uid and client_request_id = p_client_request_id;
  end if;

  if v_id is null then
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
