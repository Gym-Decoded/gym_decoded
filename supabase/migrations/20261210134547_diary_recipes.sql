alter type public.log_source add value 'recipe';

create function private.recipe_nutrients(p_ingredients jsonb, p_servings integer)
returns jsonb
language plpgsql
immutable
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(p_ingredients) is distinct from 'array' or p_servings not between 1 and 1000 then
    raise exception 'Invalid recipe' using errcode = '22023';
  end if;
  if jsonb_array_length(p_ingredients) not between 1 and 50 or exists (
    select 1 from jsonb_to_recordset(p_ingredients) as i(food_id bigint, name text, unit text, quantity numeric, nutrients jsonb)
    where i.food_id is null or i.food_id <= 0 or i.name is null or char_length(i.name) not between 1 and 200
      or i.unit is null or i.unit not in ('g', 'ml') or i.quantity is null or i.quantity < 0.01 or i.quantity > 100000
      or not coalesce(private.is_nutrient_map(i.nutrients) and i.nutrients ? 'energy-kcal', false)
  ) then
    raise exception 'Invalid recipe ingredient' using errcode = '22023';
  end if;

  -- A missing nutrient on any ingredient leaves the per-portion value unknown.
  return (
    select coalesce(jsonb_object_agg(code, amount), '{}'::jsonb)
    from (
      select n.key as code, round(sum(n.value::numeric * i.quantity) / (100 * p_servings), 4) as amount
      from jsonb_to_recordset(p_ingredients) as i(quantity numeric, nutrients jsonb)
      cross join lateral jsonb_each_text(i.nutrients) n
      group by n.key
      having count(*) = jsonb_array_length(p_ingredients)
    ) totals
  );
end
$$;

revoke execute on function private.recipe_nutrients(jsonb, integer) from public, anon;
grant execute on function private.recipe_nutrients(jsonb, integer) to authenticated, service_role;

create table public.recipes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  client_request_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  servings integer not null check (servings between 1 and 1000),
  ingredients jsonb not null,
  nutrients_per_serving jsonb generated always as (private.recipe_nutrients(ingredients, servings)) stored,
  source_url text check (char_length(source_url) <= 2048 and source_url like 'https://%'),
  instructions text check (char_length(instructions) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.recipes.ingredients is 'Ingredient snapshots in g or ml, with nutrients per 100 units. Catalogue changes do not rewrite saved recipes.';
create unique index recipes_client_request_idx on public.recipes (user_id, client_request_id);
create index recipes_user_name_idx on public.recipes (user_id, name, id);

create trigger recipes_set_updated_at before update on public.recipes
  for each row execute function private.set_updated_at();

alter table public.recipes enable row level security;
create policy "Owners manage their recipes" on public.recipes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.recipes from public, anon, authenticated;
grant select, insert, delete on public.recipes to authenticated;
grant update (name, servings, ingredients, source_url, instructions) on public.recipes to authenticated;

create function public.log_recipe(p_recipe_id bigint, p_day date, p_meal public.meal_type, p_servings numeric, p_client_request_id uuid)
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

  insert into public.food_log_entries (logged_on, meal, name, quantity, servings, nutrients, source, client_request_id)
  select p_day, p_meal, name, 1, v_servings, private.scale_nutrients(nutrients_per_serving, v_servings), 'recipe', p_client_request_id
  from public.recipes where id = p_recipe_id and user_id = v_uid returning id into v_id;
  if not found then raise exception 'Recipe not found' using errcode = 'P0002'; end if;
  return v_id;
end
$$;

revoke execute on function public.log_recipe(bigint, date, public.meal_type, numeric, uuid) from public, anon;
grant execute on function public.log_recipe(bigint, date, public.meal_type, numeric, uuid) to authenticated;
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
    case when e.source::text in ('quick_add', 'recipe') then e.source else 'custom_meal'::public.log_source end
  from public.food_log_entries e left join public.foods f on f.id = e.food_id
  where e.user_id = v_uid and e.logged_on = p_day - 1 and e.meal = p_meal
  order by e.id;

  if not found then
    raise exception 'No diary entries on the previous day' using errcode = 'P0002', hint = 'previous_diary_meal_empty';
  end if;
  return v_group_id;
end
$$;
create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return jsonb_build_object(
    'format', 'gym-decoded-export/1',
    'exported_at', now(),
    'user_id', v_uid,
    'profile', (select to_jsonb(p) from public.profiles p where p.id = v_uid),
    'profile_details', (select to_jsonb(d) from public.profile_details d where d.user_id = v_uid),
    'nutrition_targets', (select coalesce(jsonb_agg(to_jsonb(t) order by t.effective_from), '[]') from public.nutrition_targets t where t.user_id = v_uid),
    'consent_events', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]') from public.consent_events c where c.user_id = v_uid),
    'food_log_groups', (select coalesce(jsonb_agg(to_jsonb(g) order by g.logged_on, g.id), '[]') from public.food_log_groups g where g.user_id = v_uid),
    'food_log_entries', (select coalesce(jsonb_agg(to_jsonb(e) order by e.logged_on, e.id), '[]') from public.food_log_entries e where e.user_id = v_uid),
    'custom_foods', (select coalesce(jsonb_agg(to_jsonb(f) order by f.id), '[]') from public.foods f where f.owner_id = v_uid),
    'saved_meals', (select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('items',
        (select coalesce(jsonb_agg(to_jsonb(i) order by i.position), '[]') from public.saved_meal_items i where i.saved_meal_id = m.id))
        order by m.id), '[]') from public.saved_meals m where m.user_id = v_uid),
    'recipes', (select coalesce(jsonb_agg(to_jsonb(r) order by r.id), '[]') from public.recipes r where r.user_id = v_uid),
    'water_entries', (select coalesce(jsonb_agg(to_jsonb(w) order by w.logged_on, w.id), '[]') from public.water_entries w where w.user_id = v_uid),
    'weight_entries', (select coalesce(jsonb_agg(to_jsonb(w) order by w.measured_on, w.measured_at), '[]') from public.weight_entries w where w.user_id = v_uid),
    'activity_entries', (select coalesce(jsonb_agg(to_jsonb(a) order by a.logged_on, a.id), '[]') from public.activity_entries a where a.user_id = v_uid),
    'custom_exercises', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]') from public.exercises x where x.owner_id = v_uid),
    'exercise_favorites', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.exercise_favorites x where x.user_id = v_uid),
    'workouts', (select coalesce(jsonb_agg(to_jsonb(w) || jsonb_build_object('exercises',
        (select coalesce(jsonb_agg(to_jsonb(we) order by we.position), '[]') from public.workout_exercises we where we.workout_id = w.id))
        order by w.id), '[]') from public.workouts w where w.user_id = v_uid),
    'workout_sessions', (select coalesce(jsonb_agg(private.session_payload(s.id) order by s.started_at), '[]') from public.workout_sessions s where s.user_id = v_uid),
    'activity_days', (select coalesce(jsonb_agg(a.day order by a.day), '[]') from public.activity_days a where a.user_id = v_uid),
    'login_streak', (select to_jsonb(s) from public.login_streaks s where s.user_id = v_uid),
    'sharing_settings', (select to_jsonb(s) from public.sharing_settings s where s.user_id = v_uid),
    'friends', (select coalesce(jsonb_agg(jsonb_build_object(
        'username', p.username, 'display_name', p.display_name, 'status', r.status,
        'direction', case when r.requester_id = v_uid then 'sent' else 'received' end,
        'created_at', r.created_at, 'responded_at', r.responded_at) order by r.created_at), '[]')
      from public.friend_requests r
      join public.profiles p on p.id = case when r.requester_id = v_uid then r.addressee_id else r.requester_id end
      where v_uid in (r.requester_id, r.addressee_id)),
    'reminders', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.reminders r where r.user_id = v_uid),
    'shipping_addresses', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.shipping_addresses a where a.user_id = v_uid),
    'shop_orders', (select coalesce(jsonb_agg(private.shop_order_payload(o.id) order by o.placed_at), '[]') from public.shop_orders o where o.user_id = v_uid)
  );
end
$$;
