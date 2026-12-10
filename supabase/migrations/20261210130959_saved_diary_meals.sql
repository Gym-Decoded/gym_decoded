-- The diary uses the same retry lock on deployments that do not run the shop migrations.
create or replace function private.lock_client_request(p_client_request_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_client_request_id is not null then
    perform pg_advisory_xact_lock(hashtextextended((select auth.uid())::text || p_client_request_id::text, 0));
  end if;
end
$$;

comment on function private.lock_client_request(uuid) is
  'Transaction lock on (caller, client request id); call it before looking up the row of an idempotent write.';

revoke execute on function private.lock_client_request(uuid) from public, anon;
grant execute on function private.lock_client_request(uuid) to authenticated;

alter table public.saved_meals add column client_request_id uuid;

create unique index saved_meals_client_request_idx
  on public.saved_meals (user_id, client_request_id) where client_request_id is not null;

create function public.save_diary_meal(
  p_name text,
  p_day date,
  p_meal public.meal_type,
  p_entry_ids bigint[],
  p_client_request_id uuid
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_meal_id bigint;
  v_added integer;
begin
  perform private.lock_client_request(p_client_request_id);
  select id into v_meal_id from public.saved_meals
  where user_id = v_uid and client_request_id = p_client_request_id;
  if found then
    return v_meal_id;
  end if;

  if coalesce(cardinality(p_entry_ids), 0) not between 1 and 32768 then
    raise exception 'Select diary entries to save' using errcode = '22023';
  end if;

  insert into public.saved_meals (name, client_request_id)
  values (btrim(p_name), p_client_request_id)
  returning id into v_meal_id;

  insert into public.saved_meal_items (saved_meal_id, food_id, portion_id, quantity, servings, position)
  select v_meal_id, e.food_id, e.portion_id, e.quantity, e.servings, (selection.position - 1)::smallint
  from unnest(p_entry_ids) with ordinality as selection(id, position)
  join public.food_log_entries e on e.id = selection.id
  join public.foods f on f.id = e.food_id
  where e.user_id = v_uid and e.logged_on = p_day and e.meal = p_meal;

  get diagnostics v_added = row_count;
  if v_added <> cardinality(p_entry_ids) then
    raise exception 'Some diary entries could not be saved' using errcode = 'P0002', hint = 'saved_meal_entries_unavailable';
  end if;

  return v_meal_id;
end
$$;

-- Keep the existing RPC arguments and add the request id used by the diary's retry logic.
drop function public.log_saved_meal(bigint, public.meal_type, date[], numeric);

create function public.log_saved_meal(
  p_saved_meal_id bigint,
  p_meal public.meal_type,
  p_days date[] default null,
  p_servings numeric default 1,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_existing bigint[];
  v_name text;
  v_items jsonb;
begin
  perform private.lock_client_request(p_client_request_id);
  select array_agg(g.id order by g.logged_on) into v_existing
  from public.food_log_groups g where g.user_id = v_uid and g.client_request_id = p_client_request_id;
  if v_existing is not null then
    return jsonb_build_object('saved_meal_id', p_saved_meal_id, 'group_ids', to_jsonb(v_existing));
  end if;

  select name into v_name from public.saved_meals where id = p_saved_meal_id and user_id = v_uid;
  if not found then
    raise exception 'Saved meal % not found', p_saved_meal_id using errcode = 'P0002';
  end if;

  select jsonb_agg(jsonb_build_object(
    'food_id', food_id, 'portion_id', portion_id, 'quantity', quantity,
    'servings', servings * coalesce(p_servings, 1)
  ) order by position, id) into v_items
  from public.saved_meal_items
  where saved_meal_id = p_saved_meal_id and user_id = v_uid;

  if v_items is null then
    raise exception 'Saved meal % has no items', p_saved_meal_id using errcode = '22023';
  end if;

  return public.log_custom_meal(v_name, p_meal, v_items, p_days, false, p_saved_meal_id, 'saved_meal', p_client_request_id);
end
$$;

create function public.copy_previous_diary_meal(
  p_day date,
  p_meal public.meal_type,
  p_name text,
  p_client_request_id uuid
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_group_id bigint;
  v_items jsonb;
begin
  perform private.lock_client_request(p_client_request_id);
  select id into v_group_id from public.food_log_groups
  where user_id = v_uid and client_request_id = p_client_request_id and logged_on = p_day;
  if found then
    return v_group_id;
  end if;

  -- Catalogue foods use current nutrition when logged again. A historical entry
  -- without a visible catalogue food can still be copied using its snapshot.
  select jsonb_agg(jsonb_build_object(
    'food_id', f.id, 'portion_id', case when f.id is not null then e.portion_id end,
    'name', e.name, 'kind', e.kind, 'base_unit', e.base_unit,
    'quantity', e.quantity, 'servings', e.servings, 'nutrients', e.nutrients
  ) order by e.id) into v_items
  from public.food_log_entries e left join public.foods f on f.id = e.food_id
  where e.user_id = v_uid and e.logged_on = p_day - 1 and e.meal = p_meal;

  if v_items is null then
    raise exception 'No diary entries on the previous day' using errcode = 'P0002', hint = 'previous_diary_meal_empty';
  end if;

  return (public.log_custom_meal(btrim(p_name), p_meal, v_items, array[p_day],
    p_client_request_id => p_client_request_id) -> 'group_ids' ->> 0)::bigint;
end
$$;

revoke execute on function public.save_diary_meal(text, date, public.meal_type, bigint[], uuid) from public, anon;
revoke execute on function public.log_saved_meal(bigint, public.meal_type, date[], numeric, uuid) from public, anon;
revoke execute on function public.copy_previous_diary_meal(date, public.meal_type, text, uuid) from public, anon;
grant execute on function public.save_diary_meal(text, date, public.meal_type, bigint[], uuid) to authenticated;
grant execute on function public.log_saved_meal(bigint, public.meal_type, date[], numeric, uuid) to authenticated;
grant execute on function public.copy_previous_diary_meal(date, public.meal_type, text, uuid) to authenticated;
