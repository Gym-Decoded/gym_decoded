-- Gym Decoded – server rules needed by the finished app (GitHub issues #11–#25, #31, #32, #42, #48).

-- The `hello` demo table only exists on databases rebuilt from the migration history.
drop table if exists public.hello;

-- ---------------------------------------------------------------------------
-- #15 Hydration comes from drinks logged in the diary (no separate water log)
-- ---------------------------------------------------------------------------
-- A diary row counts towards hydration once when it is a drink measured in ml with less than
-- 0.5 % alcohol. Drinks whose catalogue base unit is g are not converted (density unknown).

alter table public.food_log_entries
  add column counts_as_water boolean not null default false,
  add column water_ml numeric generated always as (case when counts_as_water then quantity * servings else 0 end) stored,
  add column client_request_id uuid;

comment on column public.food_log_entries.counts_as_water is
  'Snapshot: drink in ml with < 0.5 % alcohol. water_ml (= amount) is summed into the daily hydration indicator.';

create or replace function private.food_log_entry_water_flag()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_alcohol numeric;
begin
  if tg_op = 'INSERT' or new.food_id is distinct from old.food_id or new.kind is distinct from old.kind
     or new.base_unit is distinct from old.base_unit then
    if new.food_id is not null then
      select f.alcohol_vol_percent into v_alcohol from public.foods f where f.id = new.food_id;
    end if;
    new.counts_as_water := new.kind = 'drink' and new.base_unit = 'ml' and coalesce(v_alcohol, 0) < 0.5;
  end if;
  return new;
end
$$;

-- Fires after food_log_entries_before_write (triggers run in name order), so kind/base_unit are final.
create trigger food_log_entries_water_flag before insert or update on public.food_log_entries
  for each row execute function private.food_log_entry_water_flag();

-- Entries are edited only in amount, day and meal; the nutrient snapshot is always server-computed.
revoke update on public.food_log_entries from authenticated;
grant update (logged_on, meal, quantity, servings) on public.food_log_entries to authenticated;

create unique index food_log_entries_client_request_idx
  on public.food_log_entries (user_id, client_request_id, logged_on) where client_request_id is not null;

alter table public.food_log_groups add column client_request_id uuid;
create unique index food_log_groups_client_request_idx
  on public.food_log_groups (user_id, client_request_id, logged_on) where client_request_id is not null;

-- The legacy water table stays readable/deletable for existing rows but takes no new writes.
revoke insert, update on public.water_entries from authenticated;
comment on table public.water_entries is 'Deprecated: hydration is computed from drinks in food_log_entries (water_ml). Kept for existing rows only.';

-- System drinks so water / tea are logged through the same "Přidat do deníku" form.
insert into public.foods (source, source_ref, name, kind, base_unit, nutrients, popularity, categories)
values
  ('system', 'water', 'Voda', 'drink', 'ml',
   '{"energy-kcal": 0, "energy-kj": 0, "fat": 0, "saturated-fat": 0, "carbohydrates": 0, "sugars": 0, "fiber": 0, "proteins": 0, "salt": 0}', 1000000,
   '{en:waters}'),
  ('system', 'tea-unsweetened', 'Čaj neslazený', 'drink', 'ml',
   '{"energy-kcal": 1, "energy-kj": 4, "fat": 0, "carbohydrates": 0.2, "sugars": 0, "proteins": 0, "salt": 0}', 900000,
   '{en:teas}')
on conflict (source, source_ref) do nothing;

insert into public.food_portions (food_id, kind, label, quantity, is_default, sort)
select f.id, v.kind::public.portion_kind, v.label, v.quantity, v.is_default, v.sort
from public.foods f
join (values
  ('water', 'serving', 'Sklenice', 250, true, 0),
  ('water', 'package', 'Láhev 0,5 l', 500, false, 1),
  ('water', 'package', 'Láhev 1,5 l', 1500, false, 2),
  ('tea-unsweetened', 'serving', 'Hrnek', 250, true, 0)
) as v (source_ref, kind, label, quantity, is_default, sort) on v.source_ref = f.source_ref
where f.source = 'system'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Idempotent writes (#11, #13, #16, #20, #31): retries reuse the client's request id
-- ---------------------------------------------------------------------------

alter table public.weight_entries add column client_request_id uuid;
create unique index weight_entries_client_request_idx
  on public.weight_entries (user_id, client_request_id) where client_request_id is not null;

alter table public.foods add column client_request_id uuid;
create unique index foods_client_request_idx on public.foods (owner_id, client_request_id) where client_request_id is not null;
grant insert (client_request_id) on public.foods to authenticated;

drop function public.log_food(bigint, public.meal_type, numeric, numeric, bigint, date[], public.log_source);

create or replace function public.log_food(
  p_food_id bigint,
  p_meal public.meal_type,
  p_quantity numeric default null,
  p_servings numeric default 1,
  p_portion_id bigint default null,
  p_days date[] default null,
  p_source public.log_source default 'manual',
  p_client_request_id uuid default null
)
returns setof public.food_log_entries
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_quantity numeric := p_quantity;
begin
  if p_client_request_id is not null and exists (
    select 1 from public.food_log_entries e where e.user_id = v_uid and e.client_request_id = p_client_request_id
  ) then
    return query select e.* from public.food_log_entries e
      where e.user_id = v_uid and e.client_request_id = p_client_request_id order by e.logged_on;
    return;
  end if;

  if v_quantity is null and p_portion_id is not null then
    select quantity into v_quantity from public.food_portions where id = p_portion_id and food_id = p_food_id;
  end if;
  if v_quantity is not null and (v_quantity <= 0 or v_quantity > 100000) then
    raise exception 'Quantity must be between 0 and 100000' using errcode = '22023';
  end if;

  return query
  insert into public.food_log_entries (logged_on, meal, food_id, portion_id, quantity, servings, source, client_request_id)
  select d, p_meal, p_food_id, p_portion_id, coalesce(v_quantity, 100), coalesce(p_servings, 1),
         coalesce(p_source, 'manual'), p_client_request_id
  from unnest(private.log_days(p_days)) as d
  on conflict (user_id, client_request_id, logged_on) where client_request_id is not null do nothing
  returning *;
end
$$;

comment on function public.log_food(bigint, public.meal_type, numeric, numeric, bigint, date[], public.log_source, uuid) is
  'Logs a catalogue food on one or more days. quantity = g/ml of one serving (defaults to the portion size or 100), servings = count. p_client_request_id makes retries idempotent.';

revoke execute on function public.log_food(bigint, public.meal_type, numeric, numeric, bigint, date[], public.log_source, uuid) from public, anon;
grant execute on function public.log_food(bigint, public.meal_type, numeric, numeric, bigint, date[], public.log_source, uuid) to authenticated;

drop function public.log_custom_meal(text, public.meal_type, jsonb, date[], boolean, bigint, public.log_source);

create or replace function public.log_custom_meal(
  p_name text,
  p_meal public.meal_type,
  p_items jsonb,
  p_days date[] default null,
  p_save boolean default false,
  p_saved_meal_id bigint default null,
  p_source public.log_source default null,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_saved_meal_id bigint := p_saved_meal_id;
  v_source public.log_source := coalesce(
    p_source,
    case when p_saved_meal_id is null then 'custom_meal' else 'saved_meal' end::public.log_source
  );
  v_day date;
  v_group_id bigint;
  v_group_ids bigint[] := '{}';
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'p_items must be a non-empty JSON array' using errcode = '22023';
  end if;

  if p_client_request_id is not null then
    select array_agg(g.id order by g.logged_on), max(g.saved_meal_id) into v_group_ids, v_saved_meal_id
    from public.food_log_groups g where g.user_id = v_uid and g.client_request_id = p_client_request_id;
    if v_group_ids is not null then
      return jsonb_build_object('saved_meal_id', v_saved_meal_id, 'group_ids', to_jsonb(v_group_ids));
    end if;
    v_group_ids := '{}';
    v_saved_meal_id := p_saved_meal_id;
  end if;

  if p_save and v_saved_meal_id is null then
    insert into public.saved_meals (name) values (p_name) returning id into v_saved_meal_id;
    insert into public.saved_meal_items (saved_meal_id, food_id, portion_id, quantity, servings, position)
    select v_saved_meal_id, (i ->> 'food_id')::bigint, (i ->> 'portion_id')::bigint,
           (i ->> 'quantity')::numeric, coalesce((i ->> 'servings')::numeric, 1), (ord - 1)::smallint
    from jsonb_array_elements(p_items) with ordinality as t (i, ord)
    where i ? 'food_id';
  end if;

  foreach v_day in array private.log_days(p_days) loop
    insert into public.food_log_groups (logged_on, meal, name, saved_meal_id, source, client_request_id)
    values (v_day, p_meal, p_name, v_saved_meal_id, v_source, p_client_request_id)
    returning id into v_group_id;

    insert into public.food_log_entries (
      logged_on, meal, group_id, food_id, portion_id, quantity, servings, name, kind, base_unit, nutrients, source
    )
    select
      v_day, p_meal, v_group_id,
      (i ->> 'food_id')::bigint,
      (i ->> 'portion_id')::bigint,
      coalesce((i ->> 'quantity')::numeric, 100),
      coalesce((i ->> 'servings')::numeric, 1),
      i ->> 'name',
      coalesce((i ->> 'kind')::public.food_kind, 'food'),
      coalesce((i ->> 'base_unit')::public.base_unit, 'g'),
      coalesce(i -> 'nutrients', '{}'::jsonb),
      v_source
    from jsonb_array_elements(p_items) as i;

    v_group_ids := v_group_ids || v_group_id;
  end loop;

  if v_saved_meal_id is not null then
    update public.saved_meals set last_logged_at = now() where id = v_saved_meal_id;
  end if;

  return jsonb_build_object('saved_meal_id', v_saved_meal_id, 'group_ids', to_jsonb(v_group_ids));
end
$$;

comment on function public.log_custom_meal(text, public.meal_type, jsonb, date[], boolean, bigint, public.log_source, uuid) is
  'Logs a composed meal. p_items: [{food_id, quantity, servings?, portion_id?}] or, without food_id, [{name, quantity, kind?, base_unit?, nutrients}] where nutrients are for the whole item. p_save stores it in Moje jídla.';

revoke execute on function public.log_custom_meal(text, public.meal_type, jsonb, date[], boolean, bigint, public.log_source, uuid) from public, anon;
grant execute on function public.log_custom_meal(text, public.meal_type, jsonb, date[], boolean, bigint, public.log_source, uuid) to authenticated;

-- log_saved_meal keeps its signature; it calls the new log_custom_meal.
create or replace function public.log_saved_meal(
  p_saved_meal_id bigint,
  p_meal public.meal_type,
  p_days date[] default null,
  p_servings numeric default 1
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_name text;
  v_items jsonb;
begin
  perform private.require_uid();
  select name into v_name from public.saved_meals where id = p_saved_meal_id;
  if not found then
    raise exception 'Saved meal % not found', p_saved_meal_id using errcode = 'P0002';
  end if;

  select jsonb_agg(jsonb_build_object(
           'food_id', food_id, 'portion_id', portion_id, 'quantity', quantity,
           'servings', servings * coalesce(p_servings, 1)
         ) order by position, id)
    into v_items
  from public.saved_meal_items
  where saved_meal_id = p_saved_meal_id;

  if v_items is null then
    raise exception 'Saved meal % has no items', p_saved_meal_id using errcode = '22023';
  end if;

  return public.log_custom_meal(v_name, p_meal, v_items, p_days, false, p_saved_meal_id, 'saved_meal', null);
end
$$;

-- ---------------------------------------------------------------------------
-- #22 Standalone activity (walk, run, …) separate from strength sessions
-- ---------------------------------------------------------------------------
-- Activities never change the daily energy target and are never derived from workout sessions,
-- so energy is not counted twice. energy_kcal is the user's own optional estimate.

create table public.activity_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  logged_on date not null,
  activity_type text not null,
  duration_minutes smallint not null,
  energy_kcal numeric(6, 1),
  note text,
  client_request_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activity_entries_type_length check (char_length(btrim(activity_type)) between 1 and 60),
  constraint activity_entries_duration check (duration_minutes between 1 and 1440),
  constraint activity_entries_energy check (energy_kcal between 0 and 10000),
  constraint activity_entries_note_length check (char_length(note) <= 500)
);

comment on table public.activity_entries is 'Standalone activity (Cvičení in the quick log). Does not adjust the energy target; strength workouts live in workout_sessions.';

create index activity_entries_user_day_idx on public.activity_entries (user_id, logged_on);
create unique index activity_entries_client_request_idx
  on public.activity_entries (user_id, client_request_id) where client_request_id is not null;

create trigger activity_entries_set_updated_at before update on public.activity_entries
  for each row execute function private.set_updated_at();

alter table public.activity_entries enable row level security;

create policy "Owner can read activities" on public.activity_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create activities" on public.activity_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update activities" on public.activity_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete activities" on public.activity_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.activity_entries from anon, authenticated;
grant select, delete on public.activity_entries to authenticated;
grant insert (logged_on, activity_type, duration_minutes, energy_kcal, note, client_request_id) on public.activity_entries to authenticated;
grant update (logged_on, activity_type, duration_minutes, energy_kcal, note) on public.activity_entries to authenticated;

-- ---------------------------------------------------------------------------
-- #12 / #15 / #22 Daily overview
-- ---------------------------------------------------------------------------

create or replace function public.get_diary_day(p_day date default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_day date := coalesce(p_day, private.user_today(v_uid));
  v_target public.nutrition_targets;
  v_totals jsonb;
  v_meals jsonb;
  v_water numeric;
  v_activities jsonb;
begin
  v_target := public.get_nutrition_target(v_day);

  select jsonb_build_object(
    'entries', count(*),
    'incomplete_entries', count(*) filter (where not (e.nutrients ?& array['proteins', 'carbohydrates', 'fat'])),
    'energy_kcal', round(coalesce(sum(e.energy_kcal), 0), 1),
    'protein_g', round(coalesce(sum(e.protein_g), 0), 1),
    'carbs_g', round(coalesce(sum(e.carbs_g), 0), 1),
    'sugars_g', round(coalesce(sum(e.sugars_g), 0), 1),
    'fat_g', round(coalesce(sum(e.fat_g), 0), 1),
    'saturated_fat_g', round(coalesce(sum(e.saturated_fat_g), 0), 1),
    'fiber_g', round(coalesce(sum(e.fiber_g), 0), 1),
    'salt_g', round(coalesce(sum(e.salt_g), 0), 2),
    'nutrients', coalesce(private.sum_nutrients(e.nutrients), '{}'::jsonb)
  ), coalesce(sum(e.water_ml), 0)
  into v_totals, v_water
  from public.food_log_entries e
  where e.user_id = v_uid and e.logged_on = v_day;

  with entries as (
    select e.*, jsonb_build_object(
      'type', 'entry', 'id', e.id, 'food_id', e.food_id, 'name', e.name, 'brand', e.brand, 'kind', e.kind,
      'base_unit', e.base_unit, 'portion_id', e.portion_id, 'portion_label', e.portion_label,
      'quantity', e.quantity, 'servings', e.servings, 'amount', e.amount, 'source', e.source,
      'counts_as_water', e.counts_as_water, 'water_ml', e.water_ml,
      'complete', e.nutrients ?& array['proteins', 'carbohydrates', 'fat'],
      'energy_kcal', round(e.energy_kcal, 1), 'protein_g', round(e.protein_g, 1),
      'carbs_g', round(e.carbs_g, 1), 'fat_g', round(e.fat_g, 1)
    ) as item
    from public.food_log_entries e
    where e.user_id = v_uid and e.logged_on = v_day
  ),
  items as (
    select meal, created_at, id, item, energy_kcal from entries where group_id is null
    union all
    select g.meal, g.created_at, g.id,
      jsonb_build_object(
        'type', 'group', 'id', g.id, 'name', g.name, 'saved_meal_id', g.saved_meal_id, 'source', g.source,
        'energy_kcal', round(sum(en.energy_kcal), 1), 'protein_g', round(sum(en.protein_g), 1),
        'carbs_g', round(sum(en.carbs_g), 1), 'fat_g', round(sum(en.fat_g), 1),
        'amount', sum(en.amount),
        'entries', jsonb_agg(en.item order by en.created_at, en.id)
      ),
      sum(en.energy_kcal)
    from public.food_log_groups g
    join entries en on en.group_id = g.id
    where g.user_id = v_uid and g.logged_on = v_day
    group by g.id
  ),
  meals as (
    select m.meal,
           round(coalesce(sum(i.energy_kcal), 0), 1) as energy_kcal,
           coalesce(jsonb_agg(i.item order by i.created_at, i.id) filter (where i.item is not null), '[]'::jsonb) as items
    from unnest(enum_range(null::public.meal_type)) as m (meal)
    left join items i on i.meal = m.meal
    group by m.meal
  )
  select jsonb_object_agg(meal, jsonb_build_object('energy_kcal', energy_kcal, 'items', items))
    into v_meals
  from meals;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'activity_type', a.activity_type, 'duration_minutes', a.duration_minutes,
    'energy_kcal', a.energy_kcal, 'note', a.note
  ) order by a.created_at, a.id), '[]'::jsonb)
  into v_activities
  from public.activity_entries a
  where a.user_id = v_uid and a.logged_on = v_day;

  return jsonb_build_object(
    'day', v_day,
    'target', case when v_target.id is null then null else jsonb_build_object(
      'energy_kcal', v_target.energy_kcal, 'protein_g', v_target.protein_g, 'carbs_g', v_target.carbs_g,
      'fat_g', v_target.fat_g, 'sugars_g', v_target.sugars_g, 'fiber_g', v_target.fiber_g,
      'saturated_fat_g', v_target.saturated_fat_g, 'salt_g', v_target.salt_g, 'water_ml', v_target.water_ml,
      'effective_from', v_target.effective_from
    ) end,
    'totals', v_totals,
    'remaining', case when v_target.id is null then null else jsonb_build_object(
      'energy_kcal', round(v_target.energy_kcal - (v_totals ->> 'energy_kcal')::numeric, 1),
      'protein_g', round(v_target.protein_g - (v_totals ->> 'protein_g')::numeric, 1),
      'carbs_g', round(v_target.carbs_g - (v_totals ->> 'carbs_g')::numeric, 1),
      'fat_g', round(v_target.fat_g - (v_totals ->> 'fat_g')::numeric, 1)
    ) end,
    'meals', v_meals,
    'water', jsonb_build_object('ml', round(v_water), 'target_ml', coalesce(v_target.water_ml, 2500)),
    'activities', v_activities
  );
end
$$;

comment on function public.get_diary_day(date) is
  'Daily diary: target valid that day, totals (with incomplete_entries), remaining, per-meal items, hydration from drinks and standalone activities.';

create or replace function public.get_diary_calendar(p_from date, p_to date)
returns table (day date, has_entries boolean, energy_kcal numeric, water_ml integer, weight_kg numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    d::date,
    exists (select 1 from public.food_log_entries e where e.user_id = (select auth.uid()) and e.logged_on = d::date),
    (select round(coalesce(sum(e.energy_kcal), 0), 1) from public.food_log_entries e
      where e.user_id = (select auth.uid()) and e.logged_on = d::date),
    (select round(coalesce(sum(e.water_ml), 0))::integer from public.food_log_entries e
      where e.user_id = (select auth.uid()) and e.logged_on = d::date),
    (select we.weight_kg from public.weight_entries we
      where we.user_id = (select auth.uid()) and we.measured_on = d::date
      order by we.measured_at desc limit 1)
  from generate_series(p_from, least(p_to, p_from + 92), interval '1 day') as d
$$;

-- #24: days without any entry are distinguishable from a logged zero (entries = 0).
drop function public.get_nutrition_stats(date, date);

create or replace function public.get_nutrition_stats(p_from date, p_to date)
returns table (
  day date,
  entries integer,
  incomplete_entries integer,
  energy_kcal numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  water_ml numeric,
  breakfast_kcal numeric,
  lunch_kcal numeric,
  dinner_kcal numeric,
  snack_kcal numeric,
  target_kcal integer,
  target_protein_g integer,
  target_carbs_g integer,
  target_fat_g integer,
  target_water_ml integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with days as (
    select d::date as day from generate_series(p_from, least(p_to, p_from + 366), interval '1 day') as d
  ),
  sums as (
    select e.logged_on,
      count(*) as entries,
      count(*) filter (where not (e.nutrients ?& array['proteins', 'carbohydrates', 'fat'])) as incomplete,
      sum(e.energy_kcal) as energy_kcal, sum(e.protein_g) as protein_g, sum(e.carbs_g) as carbs_g, sum(e.fat_g) as fat_g,
      sum(e.water_ml) as water_ml,
      sum(e.energy_kcal) filter (where e.meal = 'breakfast') as breakfast_kcal,
      sum(e.energy_kcal) filter (where e.meal = 'lunch') as lunch_kcal,
      sum(e.energy_kcal) filter (where e.meal = 'dinner') as dinner_kcal,
      sum(e.energy_kcal) filter (where e.meal = 'snack') as snack_kcal
    from public.food_log_entries e
    where e.user_id = (select auth.uid()) and e.logged_on between p_from and p_to
    group by e.logged_on
  )
  select
    days.day,
    coalesce(s.entries, 0)::integer, coalesce(s.incomplete, 0)::integer,
    round(coalesce(s.energy_kcal, 0), 1), round(coalesce(s.protein_g, 0), 1),
    round(coalesce(s.carbs_g, 0), 1), round(coalesce(s.fat_g, 0), 1), round(coalesce(s.water_ml, 0)),
    round(coalesce(s.breakfast_kcal, 0), 1), round(coalesce(s.lunch_kcal, 0), 1),
    round(coalesce(s.dinner_kcal, 0), 1), round(coalesce(s.snack_kcal, 0), 1),
    t.energy_kcal, t.protein_g, t.carbs_g, t.fat_g, t.water_ml
  from days
  left join sums s on s.logged_on = days.day
  left join lateral public.get_nutrition_target(days.day) t on true
  where (select auth.uid()) is not null
  order by days.day
$$;

comment on function public.get_nutrition_stats(date, date) is
  'Per-day energy, macros, hydration and kcal per meal from diary snapshots, with the target valid that day (max 367 days). entries = 0 means nothing was logged.';

revoke execute on function public.get_nutrition_stats(date, date) from public, anon;
grant execute on function public.get_nutrition_stats(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- #18 Custom exercises can be archived without touching history
-- ---------------------------------------------------------------------------

alter table public.exercises add column archived_at timestamptz;
grant update (archived_at) on public.exercises to authenticated;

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
  where e.archived_at is null
    and (p_muscle_group is null or e.muscle_group = p_muscle_group or p_muscle_group = any (e.secondary_muscle_groups))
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
-- #20 Idempotent set logging; #21 history; #25 statistics only from ended sessions
-- ---------------------------------------------------------------------------

drop function public.log_workout_set(bigint, numeric, integer);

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

comment on function public.log_workout_set(bigint, numeric, integer, integer) is
  'Records (or, when p_set_number already exists, corrects) one set of a running session. Retrying with the same set number is idempotent.';

revoke execute on function public.log_workout_set(bigint, numeric, integer, integer) from public, anon;
grant execute on function public.log_workout_set(bigint, numeric, integer, integer) to authenticated;

create or replace function public.get_workout_session(p_session_id bigint)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.session_payload(s.id)
  from public.workout_sessions s
  where s.id = p_session_id and s.user_id = (select auth.uid())
$$;

revoke execute on function public.get_workout_session(bigint) from public, anon;
grant execute on function public.get_workout_session(bigint) to authenticated;

create or replace function public.get_workout_history(p_limit integer default 20, p_offset integer default 0)
returns table (
  session_id bigint,
  workout_id bigint,
  name text,
  status public.workout_session_status,
  performed_on date,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer,
  energy_kcal numeric,
  exercise_count integer,
  set_count integer,
  volume_kg numeric,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id, s.workout_id, s.name, s.status, s.performed_on, s.started_at, s.ended_at, s.duration_seconds, s.energy_kcal,
         (select count(*) from public.workout_session_exercises se where se.session_id = s.id)::integer,
         (select count(*) from public.workout_sets ws join public.workout_session_exercises se on se.id = ws.session_exercise_id
           where se.session_id = s.id)::integer,
         (select coalesce(sum(ws.load_kg * ws.reps), 0) from public.workout_sets ws
           join public.workout_session_exercises se on se.id = ws.session_exercise_id where se.session_id = s.id),
         count(*) over ()
  from public.workout_sessions s
  where s.user_id = (select auth.uid()) and s.status in ('completed', 'aborted')
  order by s.ended_at desc, s.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

comment on function public.get_workout_history(integer, integer) is 'Finished (completed or ended early) sessions, newest first, with total_count for pagination.';

revoke execute on function public.get_workout_history(integer, integer) from public, anon;
grant execute on function public.get_workout_history(integer, integer) to authenticated;

-- Sets of a finished session can be corrected (#21); sets of other users never match the RLS policy.
create or replace function private.workout_sets_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.reps < 0 or new.load_kg < 0 then
    raise exception 'Invalid set' using errcode = '22023';
  end if;
  return new;
end
$$;

create trigger workout_sets_guard_update before update on public.workout_sets
  for each row execute function private.workout_sets_guard_update();

-- e1RM rule (#25): Brzycki on the external load only (load_kg > 0, 1–36 reps). Bodyweight-only sets
-- (load 0) have an unknown e1RM; assisted load is not modelled and must not be entered as negative.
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
  with done as (
    select s.* from public.workout_sets s
    join public.workout_session_exercises se on se.id = s.session_exercise_id
    join public.workout_sessions ws on ws.id = se.session_id
    where s.user_id = (select auth.uid()) and s.exercise_id is not null and ws.status in ('completed', 'aborted')
  ),
  last_day as (
    select distinct on (d.exercise_id) d.exercise_id, d.performed_on
    from done d
    order by d.exercise_id, d.performed_on desc
  ),
  best as (
    select distinct on (d.exercise_id) d.exercise_id, d.performed_on, d.load_kg, d.reps, d.e1rm_kg
    from done d
    join last_day l on l.exercise_id = d.exercise_id and l.performed_on = d.performed_on
    order by d.exercise_id, d.e1rm_kg desc nulls last, d.load_kg desc, d.reps desc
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
  join public.workout_session_exercises se on se.id = s.session_exercise_id
  join public.workout_sessions ws on ws.id = se.session_id
  where s.user_id = (select auth.uid())
    and ws.status in ('completed', 'aborted')
    and s.exercise_id = p_exercise_id
    and (p_from is null or s.performed_on >= p_from)
    and (p_to is null or s.performed_on <= p_to)
  order by s.performed_on, s.e1rm_kg desc nulls last, s.load_kg desc, s.reps desc
$$;

-- ---------------------------------------------------------------------------
-- #42 Recovery countdown defaults to 3 days
-- ---------------------------------------------------------------------------

alter table public.profile_details alter column default_recovery_hours set default 72;
update public.profile_details set default_recovery_hours = 72 where default_recovery_hours = 48;
grant update (recovery_hours) on public.workouts to authenticated;

alter table public.workouts add column is_favorite boolean not null default false;

drop function public.get_workouts_overview();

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
    select we.workout_id,
           count(*)::integer as exercise_count,
           sum(we.sets)::integer as total_sets,
           sum(we.sets * we.rest_seconds)::integer as total_rest_seconds,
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
    w.id, w.name, w.position, w.is_favorite, w.recovery_hours is not null,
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

comment on function public.get_workouts_overview() is
  'Routine cards: planned sets, rest, estimated length and energy, favourite flag and the recovery countdown after the last completed run (override or the profile default, 72 h).';

revoke execute on function public.get_workouts_overview() from public, anon;
grant execute on function public.get_workouts_overview() to authenticated;

-- ---------------------------------------------------------------------------
-- #32 Export own data and delete the account (works without Edge Functions)
-- ---------------------------------------------------------------------------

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

comment on function public.export_my_data() is 'Portable JSON export of everything the signed-in user owns; other people appear only as username/display name.';

revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- Requires a fresh sign-in (JWT amr timestamp at most 10 minutes old) and an emptied Storage folder.
-- Deleting auth.users cascades to every private table and revokes all refresh tokens/sessions;
-- shop orders keep their accounting snapshot with user_id set to NULL.
create or replace function private.delete_my_account(p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_last_auth bigint;
  v_files integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'SMAZAT' then
    raise exception 'Confirmation text does not match' using errcode = '22023';
  end if;

  select max((a ->> 'timestamp')::bigint) into v_last_auth
  from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a;
  if v_last_auth is null or v_last_auth < extract(epoch from now())::bigint - 600 then
    raise exception 'Recent sign-in required' using errcode = '42501', hint = 'reauthenticate';
  end if;

  select count(*) into v_files from storage.objects o
  where o.bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
    and (storage.foldername(o.name))[1] = v_uid::text;
  if v_files > 0 then
    raise exception '% stored files must be removed first', v_files using errcode = '55000', hint = 'storage_not_empty';
  end if;

  delete from auth.users where id = v_uid;
  return jsonb_build_object('deleted', true, 'user_id', v_uid);
end
$$;

revoke execute on function private.delete_my_account(text) from public, anon;
grant execute on function private.delete_my_account(text) to authenticated;

create or replace function public.delete_my_account(p_confirmation text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.delete_my_account(p_confirmation)
$$;

comment on function public.delete_my_account(text) is 'Permanently deletes the signed-in account. Needs p_confirmation = ''SMAZAT'', a sign-in within 10 minutes and no remaining own Storage files.';

revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- ---------------------------------------------------------------------------
-- #48 Orders: owner-controlled sales switch, idempotent retries, price-change check
-- ---------------------------------------------------------------------------

alter table public.shop_settings add column sales_enabled boolean not null default false;
comment on column public.shop_settings.sales_enabled is 'Orders are rejected until the owner confirms prices, delivery, cash on delivery and fulfilment (#48).';

alter table public.shop_orders add column client_request_id uuid;
create unique index shop_orders_client_request_idx on public.shop_orders (user_id, client_request_id) where client_request_id is not null;

drop function public.place_order(jsonb, text, text, text, boolean);
drop function private.place_order(jsonb, text, text, text, boolean);

create or replace function private.place_order(
  p_contact jsonb,
  p_shipping_method text,
  p_payment_method text,
  p_note text,
  p_save_address boolean,
  p_client_request_id uuid,
  p_expected_total_czk integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_shipping public.shop_shipping_methods;
  v_payment public.shop_payment_methods;
  v_items_total integer;
  v_shipping_czk integer;
  v_order_id bigint;
  v_number text;
  v_name text := btrim(coalesce(p_contact ->> 'full_name', ''));
  v_email text := lower(btrim(coalesce(p_contact ->> 'email', '')));
  v_phone text := nullif(btrim(coalesce(p_contact ->> 'phone', '')), '');
  v_street text := btrim(coalesce(p_contact ->> 'street', ''));
  v_city text := btrim(coalesce(p_contact ->> 'city', ''));
  v_postal text := btrim(coalesce(p_contact ->> 'postal_code', ''));
  v_country text := upper(coalesce(nullif(btrim(p_contact ->> 'country_code'), ''), 'CZ'));
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if p_client_request_id is not null then
    select id into v_order_id from public.shop_orders where user_id = v_uid and client_request_id = p_client_request_id;
    if found then
      return private.shop_order_payload(v_order_id);
    end if;
  end if;

  if not coalesce((select s.sales_enabled from public.shop_settings s where s.id), false) then
    raise exception 'Sales are not enabled yet' using errcode = 'P0001', hint = 'sales_disabled';
  end if;

  if char_length(v_name) < 2 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_street) < 2
     or char_length(v_city) < 2 or v_postal !~ '^\d{3} ?\d{2}$' or v_country not in ('CZ', 'SK')
     or (v_phone is not null and v_phone !~ '^\+?[0-9 ]{9,20}$') then
    raise exception 'Invalid contact details' using errcode = '22023';
  end if;

  select * into v_shipping from public.shop_shipping_methods where code = p_shipping_method and active;
  if not found then
    raise exception 'Unknown shipping method %', p_shipping_method using errcode = '22023';
  end if;
  select * into v_payment from public.shop_payment_methods where code = p_payment_method and active;
  if not found then
    raise exception 'Unknown payment method %', p_payment_method using errcode = '22023';
  end if;

  perform 1 from public.shop_product_variants v
  join public.shop_cart_items c on c.variant_id = v.id
  where c.user_id = v_uid
  for update of v;

  if not exists (select 1 from public.shop_cart_items where user_id = v_uid) then
    raise exception 'The cart is empty' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.shop_cart_items c
    join public.shop_product_variants v on v.id = c.variant_id
    join public.shop_products p on p.id = v.product_id
    where c.user_id = v_uid and not (v.active and p.active and (v.stock is null or v.stock >= c.quantity))
  ) then
    raise exception 'Some items are no longer available' using errcode = '22023', hint = 'unavailable';
  end if;

  select sum(coalesce(v.price_czk, p.price_czk) * c.quantity)::integer into v_items_total
  from public.shop_cart_items c
  join public.shop_product_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id
  where c.user_id = v_uid;

  v_shipping_czk := case
    when v_shipping.free_from_czk is not null and v_items_total >= v_shipping.free_from_czk then 0
    else v_shipping.price_czk
  end;

  if p_expected_total_czk is not null and p_expected_total_czk <> v_items_total + v_shipping_czk + v_payment.fee_czk then
    raise exception 'The total changed to % CZK', v_items_total + v_shipping_czk + v_payment.fee_czk
      using errcode = '22023', hint = 'price_changed';
  end if;

  v_number := 'GD-' || to_char(now() at time zone 'Europe/Prague', 'YYYY') || '-'
              || lpad(nextval('private.shop_order_number_seq')::text, 4, '0');

  insert into public.shop_orders (
    order_number, user_id, contact_name, contact_email, contact_phone, street, city, postal_code, country_code,
    shipping_method, payment_method, items_total_czk, shipping_czk, payment_fee_czk, total_czk, note,
    estimated_delivery_from, estimated_delivery_to, client_request_id
  ) values (
    v_number, v_uid, v_name, v_email, v_phone, v_street, v_city, v_postal, v_country,
    v_shipping.code, v_payment.code, v_items_total, v_shipping_czk, v_payment.fee_czk,
    v_items_total + v_shipping_czk + v_payment.fee_czk, nullif(btrim(p_note), ''),
    current_date + v_shipping.delivery_days_min, current_date + v_shipping.delivery_days_max, p_client_request_id
  )
  returning id into v_order_id;

  insert into public.shop_order_items (order_id, variant_id, product_slug, product_name, color_label, size, unit_price_czk, quantity)
  select v_order_id, v.id, p.slug, p.name, col.label, v.size, coalesce(v.price_czk, p.price_czk), c.quantity
  from public.shop_cart_items c
  join public.shop_product_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id
  join public.shop_colors col on col.code = v.color_code
  where c.user_id = v_uid
  order by c.id;

  update public.shop_product_variants v
     set stock = v.stock - c.quantity
    from public.shop_cart_items c
   where c.user_id = v_uid and c.variant_id = v.id and v.stock is not null;

  delete from public.shop_cart_items where user_id = v_uid;

  if coalesce(p_save_address, false) then
    update public.shipping_addresses set is_default = false where user_id = v_uid and is_default;
    insert into public.shipping_addresses (user_id, full_name, email, phone, street, city, postal_code, country_code, is_default)
    values (v_uid, v_name, v_email, v_phone, v_street, v_city, v_postal, v_country, true);
  end if;

  perform private.enqueue_email('order_confirmation', v_email, v_uid, private.shop_order_payload(v_order_id));

  return private.shop_order_payload(v_order_id);
end
$$;

revoke execute on function private.place_order(jsonb, text, text, text, boolean, uuid, integer) from public, anon;
grant execute on function private.place_order(jsonb, text, text, text, boolean, uuid, integer) to authenticated;

create or replace function public.place_order(
  p_contact jsonb,
  p_shipping_method text default 'address',
  p_payment_method text default 'cod',
  p_note text default null,
  p_save_address boolean default false,
  p_client_request_id uuid default null,
  p_expected_total_czk integer default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.place_order(p_contact, p_shipping_method, p_payment_method, p_note, p_save_address,
                             p_client_request_id, p_expected_total_czk)
$$;

comment on function public.place_order(jsonb, text, text, text, boolean, uuid, integer) is
  'Creates an order from the cart when shop_settings.sales_enabled. Prices come from the catalogue; p_expected_total_czk rejects a changed total and p_client_request_id makes retries return the same order.';

revoke execute on function public.place_order(jsonb, text, text, text, boolean, uuid, integer) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, boolean, uuid, integer) to authenticated;

create or replace function public.get_shop_status()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object('sales_enabled', coalesce((select s.sales_enabled from public.shop_settings s where s.id), false))
$$;

revoke execute on function public.get_shop_status() from public;
grant execute on function public.get_shop_status() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- #19 Save a routine atomically (name, ordered exercises, sets, rest)
-- ---------------------------------------------------------------------------

alter table public.workouts add column client_request_id uuid;
create unique index workouts_client_request_idx on public.workouts (user_id, client_request_id) where client_request_id is not null;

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

  insert into public.workout_exercises (workout_id, exercise_id, position, sets, rest_seconds)
  select v_id, (x ->> 'exercise_id')::bigint, (ord - 1)::smallint,
         coalesce((x ->> 'sets')::smallint, 3), coalesce((x ->> 'rest_seconds')::smallint, 90)
  from jsonb_array_elements(p_exercises) with ordinality as t (x, ord);

  return v_id;
end
$$;

comment on function public.save_workout(bigint, text, jsonb, uuid) is
  'Creates or replaces a routine in one transaction. p_exercises: [{exercise_id, sets, rest_seconds}] in display order. Running sessions keep their own snapshot.';

revoke execute on function public.save_workout(bigint, text, jsonb, uuid) from public, anon;
grant execute on function public.save_workout(bigint, text, jsonb, uuid) to authenticated;
