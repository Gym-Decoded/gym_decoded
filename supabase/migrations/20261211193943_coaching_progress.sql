alter table private.coaching_relationships
  add column share_weight boolean not null default false,
  add constraint coaching_weight_requires_acceptance check (accepted_at is not null or not share_weight);

create or replace function private.get_coaching()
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
        'created_at', r.created_at, 'accepted_at', r.accepted_at, 'workouts', r.workouts,
        'nutrition', r.nutrition, 'share_weight', r.share_weight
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

create function private.set_coaching_permissions(
  p_relationship_id uuid, p_workouts text, p_nutrition text, p_share_weight boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.coaching_relationships
  set workouts = p_workouts, nutrition = p_nutrition, share_weight = p_share_weight
  where id = p_relationship_id and client_id = private.require_uid() and accepted_at is not null;
  if not found then
    raise exception 'Coaching relationship unavailable' using errcode = '42501', hint = 'coaching_unavailable';
  end if;
end
$$;

create function private.get_coaching_progress(p_relationship_id uuid, p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_relationship private.coaching_relationships;
  v_from date;
  v_to date;
  v_weight jsonb;
  v_latest jsonb;
  v_workouts jsonb;
  v_nutrition jsonb;
begin
  select * into v_relationship from private.coaching_relationships
  where id = p_relationship_id and coach_id = private.require_uid() and accepted_at is not null;
  if not found then
    raise exception 'Coaching relationship unavailable' using errcode = '42501', hint = 'coaching_unavailable';
  end if;
  if p_days is null or p_days not between 1 and 365 then
    raise exception 'Invalid progress period' using errcode = '22023';
  end if;

  v_to := private.user_today(v_relationship.client_id);
  v_from := v_to - (p_days - 1);

  if v_relationship.share_weight then
    select jsonb_build_object('day', w.measured_on, 'weight_kg', w.weight_kg) into v_latest
    from public.weight_entries w
    where w.user_id = v_relationship.client_id and w.measured_on <= v_to
    order by w.measured_on desc, w.measured_at desc, w.id desc
    limit 1;

    -- The same chart convention as in personal statistics: one measurement per day.
    select jsonb_build_object(
      'latest', v_latest,
      'series', coalesce(jsonb_agg(jsonb_build_object('day', w.measured_on, 'weight_kg', w.weight_kg)
        order by w.measured_on), '[]')
    ) into v_weight
    from (
      select distinct on (measured_on) measured_on, weight_kg
      from public.weight_entries
      where user_id = v_relationship.client_id and measured_on between v_from and v_to
      order by measured_on, measured_at desc, id desc
    ) w;
  end if;

  if v_relationship.workouts <> 'none' then
    with sessions as (
      select id, user_id, duration_seconds from public.workout_sessions
      where user_id = v_relationship.client_id and status = 'completed' and performed_on between v_from and v_to
    )
    select jsonb_build_object(
      'completed', count(*),
      'duration_seconds', coalesce(sum(duration_seconds), 0),
      'sets', (select count(*) from sessions s
        join public.workout_session_exercises e on (e.session_id, e.user_id) = (s.id, s.user_id) and not e.skipped
        join public.workout_sets ws on (ws.session_exercise_id, ws.user_id) = (e.id, e.user_id))
    ) into v_workouts
    from sessions;
  end if;

  if v_relationship.nutrition <> 'none' then
    select jsonb_build_object(
      'logged_days', count(*),
      'average_kcal', avg(energy_kcal), 'average_protein_g', avg(protein_g),
      'average_carbs_g', avg(carbs_g), 'average_fat_g', avg(fat_g)
    ) into v_nutrition
    from (
      select sum(energy_kcal) as energy_kcal, sum(protein_g) as protein_g,
        sum(carbs_g) as carbs_g, sum(fat_g) as fat_g
      from public.food_log_entries
      where user_id = v_relationship.client_id and logged_on between v_from and v_to
      group by logged_on
    ) days;
  end if;

  return jsonb_build_object(
    'from', v_from, 'to', v_to, 'weight', v_weight, 'workouts', v_workouts, 'nutrition', v_nutrition
  );
end
$$;

create function public.set_coaching_permissions(
  p_relationship_id uuid, p_workouts text, p_nutrition text, p_share_weight boolean
)
returns void language sql security invoker set search_path = ''
as $$ select private.set_coaching_permissions(p_relationship_id, p_workouts, p_nutrition, p_share_weight) $$;

create function public.get_coaching_progress(p_relationship_id uuid, p_days integer)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_coaching_progress(p_relationship_id, p_days) $$;

revoke execute on function
  private.set_coaching_permissions(uuid, text, text, boolean), public.set_coaching_permissions(uuid, text, text, boolean),
  private.get_coaching_progress(uuid, integer), public.get_coaching_progress(uuid, integer)
from public, anon, authenticated;

grant execute on function
  private.set_coaching_permissions(uuid, text, text, boolean), public.set_coaching_permissions(uuid, text, text, boolean),
  private.get_coaching_progress(uuid, integer), public.get_coaching_progress(uuid, integer)
to authenticated;
