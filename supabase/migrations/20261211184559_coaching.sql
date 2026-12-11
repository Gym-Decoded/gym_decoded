-- Coaching has its own directed relationships. The client owns the permissions.
create table private.coach_modes (
  coach_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null
);

create table private.coaching_relationships (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  workouts text not null default 'none' check (workouts in ('none', 'read', 'write')),
  nutrition text not null default 'none' check (nutrition in ('none', 'read', 'write')),
  unique (client_id, coach_id),
  check (client_id <> coach_id),
  check (accepted_at is not null or (workouts = 'none' and nutrition = 'none'))
);

create index coaching_relationships_coach_id_idx on private.coaching_relationships(coach_id);

create table private.coaching_workout_writes (
  relationship_id uuid not null references private.coaching_relationships(id) on delete cascade,
  request_id uuid not null,
  session_id bigint not null references public.workout_sessions(id) on delete cascade,
  primary key (relationship_id, request_id)
);

create index coaching_workout_writes_session_id_idx on private.coaching_workout_writes(session_id);

alter table private.coach_modes enable row level security;
alter table private.coaching_relationships enable row level security;
alter table private.coaching_workout_writes enable row level security;
revoke all on private.coach_modes, private.coaching_relationships, private.coaching_workout_writes
  from public, anon, authenticated;

create function private.set_coach_mode(p_enabled boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.coach_modes(coach_id, enabled) values (private.require_uid(), p_enabled)
  on conflict (coach_id) do update set enabled = excluded.enabled
$$;

create function private.get_coaching()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select private.require_uid() as id),
  relationships as (
    select r.created_at, r.id, (r.coach_id = me.id) as as_coach, r.accepted_at is not null as accepted,
      jsonb_build_object(
        'id', r.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
        'created_at', r.created_at, 'accepted_at', r.accepted_at, 'workouts', r.workouts, 'nutrition', r.nutrition
      ) as item
    from me join private.coaching_relationships r on me.id in (r.coach_id, r.client_id)
    join public.profiles p on p.id = case when r.coach_id = me.id then r.client_id else r.coach_id end
  )
  select jsonb_build_object(
    'enabled', coalesce((select m.enabled from me join private.coach_modes m on m.coach_id = me.id), false),
    'clients', coalesce(jsonb_agg(item order by created_at desc, id) filter (where as_coach and accepted), '[]'),
    'incoming', coalesce(jsonb_agg(item order by created_at desc, id) filter (where as_coach and not accepted), '[]'),
    'coaches', coalesce(jsonb_agg(item order by created_at desc, id) filter (where not as_coach and accepted), '[]'),
    'outgoing', coalesce(jsonb_agg(item order by created_at desc, id) filter (where not as_coach and not accepted), '[]')
  ) from relationships
$$;

create function private.find_coach(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url,
    'status', case when r.accepted_at is not null then 'accepted' when r.id is not null then 'pending' else 'available' end
  )
  from public.profiles p
  join private.coach_modes m on m.coach_id = p.id and m.enabled
  left join private.coaching_relationships r on r.coach_id = p.id and r.client_id = private.require_uid()
  where p.username = lower(ltrim(btrim(p_username), '@')) and p.id <> private.require_uid()
$$;

create function private.request_coaching(p_coach_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid := private.require_uid();
begin
  if p_coach_id = v_client_id then
    raise exception 'Cannot request coaching from yourself' using errcode = '22023';
  end if;
  perform 1 from private.coach_modes where coach_id = p_coach_id and enabled for share;
  if not found then
    raise exception 'Coach is unavailable' using errcode = '42501', hint = 'coach_unavailable';
  end if;
  insert into private.coaching_relationships(client_id, coach_id) values (v_client_id, p_coach_id)
  on conflict (client_id, coach_id) do nothing;
end
$$;

create function private.update_coaching(p_relationship_id uuid, p_action text, p_workouts text, p_nutrition text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  case p_action
    when 'accept' then
      perform 1 from private.coach_modes where coach_id = v_uid and enabled for share;
      if not found then
        raise exception 'Coach mode is disabled' using errcode = '42501', hint = 'coach_mode_disabled';
      end if;
      update private.coaching_relationships set accepted_at = coalesce(accepted_at, now())
      where id = p_relationship_id and coach_id = v_uid;
    when 'permissions' then
      update private.coaching_relationships set workouts = p_workouts, nutrition = p_nutrition
      where id = p_relationship_id and client_id = v_uid and accepted_at is not null;
    when 'decline' then
      delete from private.coaching_relationships where id = p_relationship_id and coach_id = v_uid and accepted_at is null;
    when 'cancel' then
      delete from private.coaching_relationships where id = p_relationship_id and client_id = v_uid and accepted_at is null;
    when 'end' then
      delete from private.coaching_relationships
      where id = p_relationship_id and v_uid in (client_id, coach_id) and accepted_at is not null;
    else
      raise exception 'Invalid coaching action' using errcode = '22023';
  end case;
  if not found then
    raise exception 'Coaching relationship unavailable' using errcode = '42501', hint = 'coaching_unavailable';
  end if;
end
$$;

create function private.get_coaching_day(p_relationship_id uuid, p_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_relationship private.coaching_relationships;
  v_client public.profiles;
  v_workouts jsonb;
  v_nutrition jsonb;
begin
  select * into v_relationship from private.coaching_relationships
  where id = p_relationship_id and coach_id = private.require_uid() and accepted_at is not null;
  if not found then
    raise exception 'Coaching relationship unavailable' using errcode = '42501', hint = 'coaching_unavailable';
  end if;
  select * into v_client from public.profiles where id = v_relationship.client_id;

  if v_relationship.workouts <> 'none' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'name', s.name, 'status', s.status,
      'duration_seconds', coalesce(s.duration_seconds,
        greatest(0, extract(epoch from (coalesce(s.ended_at, s.paused_at, now()) - s.started_at))::integer - s.paused_seconds)),
      'exercises', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', se.id, 'name', se.name, 'skipped', se.skipped,
          'sets', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', ws.id, 'set_number', ws.set_number, 'load_kg', ws.load_kg, 'reps', ws.reps
            ) order by ws.set_number) from public.workout_sets ws where ws.session_exercise_id = se.id
          ), '[]'),
          'cardio', (
            select jsonb_build_object('duration_seconds', c.duration_seconds, 'distance_km', c.distance_km)
            from public.workout_cardio_entries c where c.session_exercise_id = se.id
          )
        ) order by se.position, se.id) from public.workout_session_exercises se where se.session_id = s.id
      ), '[]')
    ) order by s.started_at desc), '[]') into v_workouts
    from public.workout_sessions s
    where s.user_id = v_client.id and s.performed_on = p_day and s.status in ('completed', 'aborted');
  end if;

  if v_relationship.nutrition <> 'none' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'meal', e.meal, 'name', e.name, 'group_name', g.name, 'amount', e.amount,
      'base_unit', e.base_unit, 'source', e.source, 'energy_kcal', e.energy_kcal,
      'protein_g', e.protein_g, 'carbs_g', e.carbs_g, 'fat_g', e.fat_g
    ) order by e.id), '[]') into v_nutrition
    from public.food_log_entries e
    left join public.food_log_groups g on (g.id, g.user_id) = (e.group_id, e.user_id)
    where e.user_id = v_client.id and e.logged_on = p_day;
  end if;

  return jsonb_build_object(
    'client', jsonb_build_object('username', v_client.username, 'display_name', v_client.display_name, 'avatar_url', v_client.avatar_url),
    'client_today', private.user_today(v_client.id),
    'workouts_access', v_relationship.workouts, 'nutrition_access', v_relationship.nutrition,
    'workouts', v_workouts, 'nutrition', v_nutrition
  );
end
$$;

-- Lock the relationship during each delegated write, including the permission check.
-- Revocation, ending a collaboration and an in-flight write therefore serialize on the same row.
create function private.coaching_write_client(p_relationship_id uuid, p_domain text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_client_id uuid;
begin
  select r.client_id into v_client_id from private.coaching_relationships r
  where r.id = p_relationship_id and r.coach_id = private.require_uid() and r.accepted_at is not null
    and (case p_domain when 'workouts' then r.workouts when 'nutrition' then r.nutrition end) = 'write'
  for update;
  if not found then
    raise exception 'Coaching write permission required' using errcode = '42501', hint = 'coaching_access_changed';
  end if;
  return v_client_id;
end
$$;

create function private.log_coaching_food(
  p_relationship_id uuid, p_day date, p_meal public.meal_type,
  p_food_id bigint, p_quantity numeric, p_request_id uuid
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid := private.coaching_write_client(p_relationship_id, 'nutrition');
  v_request_id uuid := md5(p_relationship_id::text || ':' || p_request_id::text)::uuid;
  v_entry_id bigint;
begin
  if p_request_id is null or p_day is null or not isfinite(p_day) or
    p_quantity is null or p_quantity <= 0 or p_quantity > 100000 then
    raise exception 'Invalid diary entry' using errcode = '22023';
  end if;
  select id into v_entry_id from public.food_log_entries
  where user_id = v_client_id and client_request_id = v_request_id and logged_on = p_day;
  if found then
    return v_entry_id;
  end if;

  -- The existing diary trigger takes a nutrient and portion snapshot from this catalogue food.
  perform 1 from public.foods where id = p_food_id and owner_id is null and retired_at is null;
  if not found then
    raise exception 'Catalogue food unavailable' using errcode = 'P0002';
  end if;
  insert into public.food_log_entries(user_id, logged_on, meal, food_id, quantity, client_request_id)
  values (v_client_id, p_day, p_meal, p_food_id, p_quantity, v_request_id)
  returning id into v_entry_id;
  return v_entry_id;
end
$$;

create function private.log_coaching_workout(
  p_relationship_id uuid, p_day date, p_name text, p_minutes integer, p_exercises jsonb, p_request_id uuid
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid := private.coaching_write_client(p_relationship_id, 'workouts');
  v_session_id bigint;
  v_session_exercise_id bigint;
  v_started_at timestamptz;
  v_ended_at timestamptz;
  v_exercise record;
  v_catalogue public.exercises;
  v_sets jsonb;
begin
  if p_request_id is null or p_day is null or p_day not between date '0001-01-01' and private.user_today(v_client_id)
    or p_minutes is null or p_minutes not between 1 and 1440
    or p_name is null or char_length(btrim(p_name)) not between 1 and 80
    or jsonb_typeof(p_exercises) is distinct from 'array' or jsonb_array_length(p_exercises) > 20 then
    raise exception 'Invalid workout entry' using errcode = '22023';
  end if;
  select session_id into v_session_id from private.coaching_workout_writes
  where relationship_id = p_relationship_id and request_id = p_request_id;
  if found then
    return v_session_id;
  end if;

  -- A manually recorded session has a calendar date and duration, without a measured start time.
  v_ended_at := least(now(), (p_day + time '12:00') at time zone coalesce(
    (select timezone from public.profile_details where user_id = v_client_id), 'Europe/Prague'
  ));
  v_started_at := v_ended_at - make_interval(mins => p_minutes);
  insert into public.workout_sessions(user_id, name, status, performed_on, started_at, ended_at, duration_seconds)
  values (v_client_id, btrim(p_name), 'completed', p_day, v_started_at, v_ended_at, p_minutes * 60)
  returning id into v_session_id;

  insert into private.coaching_workout_writes(relationship_id, request_id, session_id)
  values (p_relationship_id, p_request_id, v_session_id);

  for v_exercise in select item, position from jsonb_array_elements(p_exercises) with ordinality as x(item, position)
  loop
    v_sets := v_exercise.item -> 'sets';
    select * into v_catalogue from public.exercises
    where id = (v_exercise.item ->> 'exercise_id')::bigint and owner_id is null and archived_at is null and kind = 'strength';
    if not found or jsonb_typeof(v_sets) is distinct from 'array'
      or jsonb_array_length(v_sets) not between 1 and 20 then
      raise exception 'Invalid workout exercise' using errcode = '22023';
    end if;
    insert into public.workout_session_exercises(
      session_id, user_id, exercise_id, name, position, planned_sets, completed_at, kind
    ) values (
      v_session_id, v_client_id, v_catalogue.id, v_catalogue.name, v_exercise.position - 1,
      jsonb_array_length(v_sets), v_ended_at, v_catalogue.kind
    ) returning id into v_session_exercise_id;
    insert into public.workout_sets(session_exercise_id, user_id, set_number, load_kg, reps, performed_on, completed_at)
    select v_session_exercise_id, v_client_id, position, (item ->> 'load_kg')::numeric,
      (item ->> 'reps')::smallint, p_day, v_ended_at
    from jsonb_array_elements(v_sets) with ordinality as x(item, position);
  end loop;

  return v_session_id;
end
$$;

create or replace function private.workout_sets_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_kind text;
  v_session_id bigint;
  v_delegated boolean := false;
begin
  select se.exercise_id, s.performed_on, se.kind, s.id
    into new.exercise_id, new.performed_on, v_kind, v_session_id
  from public.workout_session_exercises se
  join public.workout_sessions s on s.id = se.session_id
  where se.id = new.session_exercise_id;

  -- The coaching RPC records already-completed sessions, including while a client has
  -- a live workout. Normal inserts still go through the running-session guard.
  if current_user = (
    select pg_get_userbyid(proowner) from pg_proc
    where oid = 'private.log_coaching_workout(uuid,date,text,integer,jsonb,uuid)'::regprocedure
  ) then
    select exists (
      select 1 from private.coaching_workout_writes where session_id = v_session_id
    ) into v_delegated;
  end if;

  if not v_delegated then
    v_kind := private.require_running_session_exercise(new.session_exercise_id);
  end if;
  if v_kind = 'cardio' then
    raise exception 'Cardio is logged with log_cardio' using errcode = '22023';
  end if;

  if new.set_number is null then
    select coalesce(max(set_number), 0) + 1 into new.set_number
    from public.workout_sets where session_exercise_id = new.session_exercise_id;
  end if;
  return new;
end
$$;

create function public.set_coach_mode(p_enabled boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.set_coach_mode(p_enabled) $$;

create function public.get_coaching()
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_coaching() $$;

create function public.find_coach(p_username text)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.find_coach(p_username) $$;

create function public.request_coaching(p_coach_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.request_coaching(p_coach_id) $$;

create function public.update_coaching(
  p_relationship_id uuid, p_action text, p_workouts text default null, p_nutrition text default null
)
returns void language sql security invoker set search_path = ''
as $$ select private.update_coaching(p_relationship_id, p_action, p_workouts, p_nutrition) $$;

create function public.get_coaching_day(p_relationship_id uuid, p_day date)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_coaching_day(p_relationship_id, p_day) $$;

create function public.log_coaching_food(
  p_relationship_id uuid, p_day date, p_meal public.meal_type, p_food_id bigint, p_quantity numeric, p_request_id uuid
)
returns bigint language sql security invoker set search_path = ''
as $$ select private.log_coaching_food(p_relationship_id, p_day, p_meal, p_food_id, p_quantity, p_request_id) $$;

create function public.log_coaching_workout(
  p_relationship_id uuid, p_day date, p_name text, p_minutes integer, p_exercises jsonb, p_request_id uuid
)
returns bigint language sql security invoker set search_path = ''
as $$ select private.log_coaching_workout(p_relationship_id, p_day, p_name, p_minutes, p_exercises, p_request_id) $$;

revoke execute on function private.coaching_write_client(uuid, text) from public, anon, authenticated;

revoke execute on function
  private.set_coach_mode(boolean), private.get_coaching(), private.find_coach(text), private.request_coaching(uuid),
  private.update_coaching(uuid, text, text, text), private.get_coaching_day(uuid, date),
  private.log_coaching_food(uuid, date, public.meal_type, bigint, numeric, uuid),
  private.log_coaching_workout(uuid, date, text, integer, jsonb, uuid),
  public.set_coach_mode(boolean), public.get_coaching(), public.find_coach(text), public.request_coaching(uuid),
  public.update_coaching(uuid, text, text, text), public.get_coaching_day(uuid, date),
  public.log_coaching_food(uuid, date, public.meal_type, bigint, numeric, uuid),
  public.log_coaching_workout(uuid, date, text, integer, jsonb, uuid)
from public, anon, authenticated;

grant execute on function
  private.set_coach_mode(boolean), private.get_coaching(), private.find_coach(text), private.request_coaching(uuid),
  private.update_coaching(uuid, text, text, text), private.get_coaching_day(uuid, date),
  private.log_coaching_food(uuid, date, public.meal_type, bigint, numeric, uuid),
  private.log_coaching_workout(uuid, date, text, integer, jsonb, uuid),
  public.set_coach_mode(boolean), public.get_coaching(), public.find_coach(text), public.request_coaching(uuid),
  public.update_coaching(uuid, text, text, text), public.get_coaching_day(uuid, date),
  public.log_coaching_food(uuid, date, public.meal_type, bigint, numeric, uuid),
  public.log_coaching_workout(uuid, date, text, integer, jsonb, uuid)
to authenticated;

alter function public.export_my_data() set schema private;
alter function private.export_my_data() rename to export_my_data_without_coaching;

create function public.export_my_data()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select private.export_my_data_without_coaching()
    || jsonb_build_object('coaching', private.get_coaching())
$$;

comment on function public.export_my_data() is 'Portable JSON export of the signed-in user and their relationships.';
revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
