alter type public.log_source add value 'quick_add';

create function public.log_food_batch(
  p_day date,
  p_meal public.meal_type,
  p_items jsonb,
  p_client_request_id uuid
)
returns bigint[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item record;
  v_entry_id bigint;
  v_entry_ids bigint[] := '{}';
begin
  perform private.require_uid();
  if p_day is null or p_client_request_id is null or jsonb_typeof(p_items) is distinct from 'array'
    or jsonb_array_length(p_items) = 0 then
    raise exception 'A date, request id and at least one food are required' using errcode = '22023';
  end if;

  perform private.lock_client_request(p_client_request_id);
  for v_item in
    select item, position from jsonb_array_elements(p_items) with ordinality as items(item, position)
  loop
    if (v_item.item ->> 'food_id') is null or (v_item.item ->> 'quantity') is null then
      raise exception 'Each food needs an id and quantity' using errcode = '22023';
    end if;

    -- One transaction for the whole selection and a stable request id for each row.
    select entry.id into v_entry_id from public.log_food(
      p_food_id => (v_item.item ->> 'food_id')::bigint,
      p_meal => p_meal,
      p_quantity => (v_item.item ->> 'quantity')::numeric,
      p_servings => coalesce((v_item.item ->> 'servings')::numeric, 1),
      p_days => array[p_day],
      p_client_request_id => md5(p_client_request_id::text || ':' || v_item.position::text)::uuid
    ) as entry;
    v_entry_ids := array_append(v_entry_ids, v_entry_id);
  end loop;

  return v_entry_ids;
end
$$;

-- The public wrapper stays invoker-only. This narrow write can replace the
-- snapshot of a caller-owned calorie entry, never a catalogue food's snapshot.
create function private.update_quick_nutrition_entry(
  p_entry_id bigint,
  p_day date,
  p_meal public.meal_type,
  p_nutrients jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_entry_id bigint;
begin
  if not coalesce(private.is_nutrient_map(p_nutrients), false)
    or not (p_nutrients ? 'energy-kcal')
    or (p_nutrients - array['energy-kcal', 'proteins', 'carbohydrates', 'fat']) <> '{}'::jsonb then
    raise exception 'Invalid quick nutrition values' using errcode = '22023';
  end if;

  update public.food_log_entries e
  set logged_on = p_day, meal = p_meal, nutrients = p_nutrients
  where e.id = p_entry_id and e.user_id = v_uid and e.source = 'quick_add'
    and e.food_id is null and e.group_id is null
  returning e.id into v_entry_id;

  if not found then
    raise exception 'Diary entry not found' using errcode = 'P0002';
  end if;
  return v_entry_id;
end
$$;

create function public.update_quick_nutrition_entry(
  p_entry_id bigint,
  p_day date,
  p_meal public.meal_type,
  p_nutrients jsonb
)
returns bigint
language sql
security invoker
set search_path = ''
as $$
  select private.update_quick_nutrition_entry(p_entry_id, p_day, p_meal, p_nutrients)
$$;

-- Keep the quick-add marker in a mixed copy so entries with no measured
-- portion are displayed as such inside the copied group.
create or replace function public.copy_previous_diary_meal(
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
begin
  perform private.lock_client_request(p_client_request_id);
  select id into v_group_id from public.food_log_groups
  where user_id = v_uid and client_request_id = p_client_request_id and logged_on = p_day;
  if found then
    return v_group_id;
  end if;

  insert into public.food_log_groups (logged_on, meal, name, client_request_id)
  values (p_day, p_meal, btrim(p_name), p_client_request_id)
  returning id into v_group_id;

  insert into public.food_log_entries (
    logged_on, meal, group_id, food_id, portion_id, quantity, servings, name, kind, base_unit, nutrients, source
  )
  select p_day, p_meal, v_group_id, f.id, case when f.id is not null then e.portion_id end,
    e.quantity, e.servings, e.name, e.kind, e.base_unit, e.nutrients,
    case when e.source = 'quick_add' then e.source else 'custom_meal'::public.log_source end
  from public.food_log_entries e left join public.foods f on f.id = e.food_id
  where e.user_id = v_uid and e.logged_on = p_day - 1 and e.meal = p_meal
  order by e.id;

  if not found then
    raise exception 'No diary entries on the previous day' using errcode = 'P0002', hint = 'previous_diary_meal_empty';
  end if;
  return v_group_id;
end
$$;

revoke execute on function public.log_food_batch(date, public.meal_type, jsonb, uuid) from public, anon;
revoke execute on function private.update_quick_nutrition_entry(bigint, date, public.meal_type, jsonb) from public, anon;
revoke execute on function public.update_quick_nutrition_entry(bigint, date, public.meal_type, jsonb) from public, anon;
grant execute on function public.log_food_batch(date, public.meal_type, jsonb, uuid) to authenticated;
grant execute on function private.update_quick_nutrition_entry(bigint, date, public.meal_type, jsonb) to authenticated;
grant execute on function public.update_quick_nutrition_entry(bigint, date, public.meal_type, jsonb) to authenticated;
