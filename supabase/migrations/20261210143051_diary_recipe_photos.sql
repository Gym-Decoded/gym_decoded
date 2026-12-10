alter table public.food_log_entries
  add column recipe_photo_data text,
  add constraint food_log_entries_recipe_photo_check check (
    recipe_photo_data is null or (
      source = 'recipe' and food_id is null
      and octet_length(recipe_photo_data) <= 54639
      and recipe_photo_data ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$'
      and length(rtrim(split_part(recipe_photo_data, ',', 2), '=')) <= 54614
    )
  );

comment on column public.food_log_entries.recipe_photo_data is
  'Compressed recipe photo at the time of logging, independent of later recipe edits.';

-- Old logs did not store the recipe ID. Restore a photo only for a unique match
-- with the same owner, name and nutrients, unchanged since the entry was logged.
with matched as (
  select e.id, max(r.photo_data) as photo_data
  from public.food_log_entries e
  join public.recipes r on r.user_id = e.user_id and r.name = e.name and r.created_at <= e.created_at
    and private.scale_nutrients(r.nutrients_per_serving, e.servings) = e.nutrients
  where e.source = 'recipe' and e.food_id is null and e.quantity = 1
  group by e.id
  having count(*) = 1 and max(r.updated_at) <= max(e.created_at) and max(r.photo_data) is not null
)
update public.food_log_entries e
set recipe_photo_data = matched.photo_data
from matched
where e.id = matched.id;

create or replace function public.log_recipe(p_recipe_id bigint, p_day date, p_meal public.meal_type, p_servings numeric, p_client_request_id uuid)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_id bigint;
  v_servings numeric(6, 2);
begin
  if p_servings is null or p_servings < 0.01 or p_servings > 1000 or p_servings is distinct from round(p_servings, 2) then
    raise exception 'Invalid recipe servings' using errcode = '22023';
  end if;
  v_servings := p_servings;
  perform private.lock_client_request(p_client_request_id);
  select id into v_id from public.food_log_entries
  where user_id = v_uid and client_request_id = p_client_request_id and logged_on = p_day and source::text = 'recipe';
  if found then return v_id; end if;

  insert into public.food_log_entries (logged_on, meal, name, quantity, servings, nutrients, source, client_request_id, recipe_photo_data)
  select p_day, p_meal, name, 1, v_servings, private.scale_nutrients(nutrients_per_serving, v_servings), 'recipe', p_client_request_id, photo_data
  from public.recipes where id = p_recipe_id and user_id = v_uid returning id into v_id;
  if not found then raise exception 'Recipe not found' using errcode = 'P0002'; end if;
  return v_id;
end
$$;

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
    logged_on, meal, group_id, food_id, portion_id, quantity, servings, name, kind, base_unit, nutrients, source, recipe_photo_data
  )
  select p_day, p_meal, v_group_id, f.id, case when f.id is not null then e.portion_id end,
    e.quantity, e.servings, e.name, e.kind, e.base_unit, e.nutrients,
    case when e.source::text in ('quick_add', 'recipe') then e.source else 'custom_meal'::public.log_source end,
    e.recipe_photo_data
  from public.food_log_entries e left join public.foods f on f.id = e.food_id
  where e.user_id = v_uid and e.logged_on = p_day - 1 and e.meal = p_meal
  order by e.id;

  if not found then
    raise exception 'No diary entries on the previous day' using errcode = 'P0002', hint = 'previous_diary_meal_empty';
  end if;
  return v_group_id;
end
$$;
