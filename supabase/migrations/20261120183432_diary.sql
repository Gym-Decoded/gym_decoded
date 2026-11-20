-- Gym Decoded – diary: saved meals ("Moje jídla"), food log, water, weight, daily overview, statistics, target suggestion.

create type public.log_source as enum ('manual', 'barcode', 'voice', 'photo', 'saved_meal', 'custom_meal');

-- ---------------------------------------------------------------------------
-- Saved meals ("Moje jídla")
-- ---------------------------------------------------------------------------

create table public.saved_meals (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  last_logged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_meals_name_length check (char_length(name) between 1 and 120),
  constraint saved_meals_id_user_key unique (id, user_id)
);

create index saved_meals_user_id_idx on public.saved_meals (user_id);

create trigger saved_meals_set_updated_at before update on public.saved_meals
  for each row execute function private.set_updated_at();

create table public.saved_meal_items (
  id bigint generated always as identity primary key,
  saved_meal_id bigint not null,
  user_id uuid not null default auth.uid(),
  food_id bigint not null references public.foods (id) on delete cascade,
  portion_id bigint references public.food_portions (id) on delete set null,
  quantity numeric(9, 2) not null,
  servings numeric(6, 2) not null default 1,
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint saved_meal_items_meal_fkey foreign key (saved_meal_id, user_id)
    references public.saved_meals (id, user_id) on delete cascade,
  constraint saved_meal_items_quantity check (quantity > 0 and quantity <= 100000),
  constraint saved_meal_items_servings check (servings > 0 and servings <= 1000)
);

comment on column public.saved_meal_items.quantity is 'Amount of one serving in the food base unit (g / ml); total = quantity * servings.';

create index saved_meal_items_saved_meal_id_idx on public.saved_meal_items (saved_meal_id, user_id);
create index saved_meal_items_food_id_idx on public.saved_meal_items (food_id);
create index saved_meal_items_portion_id_idx on public.saved_meal_items (portion_id);

-- ---------------------------------------------------------------------------
-- Food log
-- ---------------------------------------------------------------------------

-- A composed meal logged as one row in the diary (custom meal, saved meal, photo estimate).
create table public.food_log_groups (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  logged_on date not null,
  meal public.meal_type not null,
  name text not null,
  saved_meal_id bigint references public.saved_meals (id) on delete set null,
  source public.log_source not null default 'custom_meal',
  created_at timestamptz not null default now(),
  constraint food_log_groups_name_length check (char_length(name) between 1 and 120),
  constraint food_log_groups_id_user_key unique (id, user_id)
);

create index food_log_groups_user_day_idx on public.food_log_groups (user_id, logged_on);
create index food_log_groups_saved_meal_id_idx on public.food_log_groups (saved_meal_id);

create table public.food_log_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  logged_on date not null,
  meal public.meal_type not null,
  group_id bigint,
  food_id bigint references public.foods (id) on delete set null,
  name text not null,
  brand text,
  kind public.food_kind not null default 'food',
  base_unit public.base_unit not null default 'g',
  portion_id bigint references public.food_portions (id) on delete set null,
  portion_label text,
  quantity numeric(9, 2) not null default 100,
  servings numeric(6, 2) not null default 1,
  amount numeric generated always as (quantity * servings) stored,
  nutrients jsonb not null default '{}'::jsonb,
  energy_kcal numeric generated always as (coalesce((nutrients ->> 'energy-kcal')::numeric, 0)) stored,
  protein_g numeric generated always as (coalesce((nutrients ->> 'proteins')::numeric, 0)) stored,
  carbs_g numeric generated always as (coalesce((nutrients ->> 'carbohydrates')::numeric, 0)) stored,
  sugars_g numeric generated always as (coalesce((nutrients ->> 'sugars')::numeric, 0)) stored,
  fat_g numeric generated always as (coalesce((nutrients ->> 'fat')::numeric, 0)) stored,
  saturated_fat_g numeric generated always as (coalesce((nutrients ->> 'saturated-fat')::numeric, 0)) stored,
  fiber_g numeric generated always as (coalesce((nutrients ->> 'fiber')::numeric, 0)) stored,
  salt_g numeric generated always as (coalesce((nutrients ->> 'salt')::numeric, 0)) stored,
  source public.log_source not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint food_log_entries_group_fkey foreign key (group_id, user_id)
    references public.food_log_groups (id, user_id) on delete cascade,
  constraint food_log_entries_quantity check (quantity > 0 and quantity <= 100000),
  constraint food_log_entries_servings check (servings > 0 and servings <= 1000),
  constraint food_log_entries_name_length check (char_length(name) between 1 and 200),
  constraint food_log_entries_nutrients_map check (private.is_nutrient_map(nutrients) and nutrients ? 'energy-kcal')
);

comment on table public.food_log_entries is 'Diary rows. nutrients is a snapshot for the logged amount (not per 100), so later catalogue edits do not rewrite history.';

create index food_log_entries_user_day_idx on public.food_log_entries (user_id, logged_on);
create index food_log_entries_user_food_idx on public.food_log_entries (user_id, food_id, created_at desc) where food_id is not null;
create index food_log_entries_group_id_idx on public.food_log_entries (group_id, user_id) where group_id is not null;
create index food_log_entries_food_id_idx on public.food_log_entries (food_id);
create index food_log_entries_portion_id_idx on public.food_log_entries (portion_id);

-- Fills the snapshot from the catalogue (per 100 g/ml × amount). Entries without food_id
-- (photo / voice estimates) must carry their own nutrients and are rescaled when the amount changes.
create or replace function private.food_log_entry_before_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_food public.foods;
begin
  if new.portion_id is not null and (tg_op = 'INSERT' or new.portion_id is distinct from old.portion_id) then
    select coalesce(new.portion_label, p.label) into new.portion_label
    from public.food_portions p
    where p.id = new.portion_id and p.food_id = new.food_id;
    if not found then
      raise exception 'Portion % does not belong to food %', new.portion_id, new.food_id using errcode = '23503';
    end if;
  end if;

  if new.food_id is not null and (
    tg_op = 'INSERT'
    or new.food_id is distinct from old.food_id
    or new.quantity is distinct from old.quantity
    or new.servings is distinct from old.servings
  ) then
    select * into v_food from public.foods where id = new.food_id;
    if not found then
      raise exception 'Food % not found', new.food_id using errcode = 'P0002';
    end if;
    new.nutrients := private.scale_nutrients(v_food.nutrients, new.quantity * new.servings / 100);
    if tg_op = 'INSERT' or new.food_id is distinct from old.food_id then
      new.name := coalesce(new.name, v_food.name);
      new.brand := coalesce(new.brand, v_food.brand);
      new.kind := v_food.kind;
      new.base_unit := v_food.base_unit;
    end if;
  elsif tg_op = 'UPDATE' and new.food_id is null and new.nutrients = old.nutrients
        and (new.quantity is distinct from old.quantity or new.servings is distinct from old.servings) then
    new.nutrients := private.scale_nutrients(old.nutrients, (new.quantity * new.servings) / (old.quantity * old.servings));
  end if;

  return new;
end
$$;

create trigger food_log_entries_before_write before insert or update on public.food_log_entries
  for each row execute function private.food_log_entry_before_write();

create trigger food_log_entries_set_updated_at before update on public.food_log_entries
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Water and body weight
-- ---------------------------------------------------------------------------

create table public.water_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  logged_on date not null,
  amount_ml smallint not null,
  created_at timestamptz not null default now(),
  constraint water_entries_amount check (amount_ml between 1 and 5000)
);

create index water_entries_user_day_idx on public.water_entries (user_id, logged_on);

create table public.weight_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  measured_on date not null,
  measured_at timestamptz not null default now(),
  weight_kg numeric(5, 2) not null,
  note text,
  created_at timestamptz not null default now(),
  constraint weight_entries_weight check (weight_kg between 20 and 400),
  constraint weight_entries_note_length check (char_length(note) <= 500)
);

create index weight_entries_user_measured_idx on public.weight_entries (user_id, measured_on desc, measured_at desc);

-- ---------------------------------------------------------------------------
-- RLS: every diary table is owner-only
-- ---------------------------------------------------------------------------

alter table public.saved_meals enable row level security;
alter table public.saved_meal_items enable row level security;
alter table public.food_log_groups enable row level security;
alter table public.food_log_entries enable row level security;
alter table public.water_entries enable row level security;
alter table public.weight_entries enable row level security;

create policy "Owner can read saved meals" on public.saved_meals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create saved meals" on public.saved_meals
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update saved meals" on public.saved_meals
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete saved meals" on public.saved_meals
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read saved meal items" on public.saved_meal_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can add visible foods to saved meals" on public.saved_meal_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.foods f where f.id = food_id));
create policy "Owner can update saved meal items" on public.saved_meal_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.foods f where f.id = food_id));
create policy "Owner can delete saved meal items" on public.saved_meal_items
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read log groups" on public.food_log_groups
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create log groups" on public.food_log_groups
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update log groups" on public.food_log_groups
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete log groups" on public.food_log_groups
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read log entries" on public.food_log_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create log entries" on public.food_log_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update log entries" on public.food_log_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete log entries" on public.food_log_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read water entries" on public.water_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create water entries" on public.water_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update water entries" on public.water_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete water entries" on public.water_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owner can read weight entries" on public.weight_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create weight entries" on public.weight_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update weight entries" on public.weight_entries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete weight entries" on public.weight_entries
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.saved_meals, public.saved_meal_items, public.food_log_groups, public.food_log_entries,
  public.water_entries, public.weight_entries from anon, authenticated;
grant select, insert, update, delete on public.saved_meals, public.saved_meal_items, public.food_log_groups,
  public.food_log_entries, public.water_entries, public.weight_entries to authenticated;

-- ---------------------------------------------------------------------------
-- Saved meal totals
-- ---------------------------------------------------------------------------

create view public.saved_meal_totals
with (security_invoker = true)
as
select
  m.id as saved_meal_id,
  m.user_id,
  m.name,
  count(i.id)::integer as item_count,
  coalesce(sum(i.quantity * i.servings), 0) as total_amount,
  coalesce(private.sum_nutrients(private.scale_nutrients(f.nutrients, i.quantity * i.servings / 100)), '{}'::jsonb) as nutrients,
  round(coalesce(sum(f.energy_kcal * i.quantity * i.servings / 100), 0), 1) as energy_kcal,
  round(coalesce(sum(f.protein_g * i.quantity * i.servings / 100), 0), 1) as protein_g,
  round(coalesce(sum(f.carbs_g * i.quantity * i.servings / 100), 0), 1) as carbs_g,
  round(coalesce(sum(f.fat_g * i.quantity * i.servings / 100), 0), 1) as fat_g,
  m.last_logged_at,
  m.created_at
from public.saved_meals m
left join public.saved_meal_items i on i.saved_meal_id = m.id
left join public.foods f on f.id = i.food_id
group by m.id;

revoke all on public.saved_meal_totals from anon, authenticated;
grant select on public.saved_meal_totals to authenticated;

-- ---------------------------------------------------------------------------
-- Logging RPCs
-- ---------------------------------------------------------------------------

create or replace function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  return auth.uid();
end
$$;

grant execute on function private.require_uid() to authenticated, service_role;

create or replace function private.log_days(p_days date[])
returns date[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_days date[];
begin
  select array_agg(distinct d order by d) into v_days
  from unnest(coalesce(p_days, array[private.user_today(auth.uid())])) as d
  where d is not null;
  if coalesce(cardinality(v_days), 0) = 0 then
    v_days := array[private.user_today(auth.uid())];
  end if;
  if cardinality(v_days) > 31 then
    raise exception 'At most 31 days can be logged at once' using errcode = '22023';
  end if;
  return v_days;
end
$$;

grant execute on function private.log_days(date[]) to authenticated, service_role;

create or replace function public.log_food(
  p_food_id bigint,
  p_meal public.meal_type,
  p_quantity numeric default null,
  p_servings numeric default 1,
  p_portion_id bigint default null,
  p_days date[] default null,
  p_source public.log_source default 'manual'
)
returns setof public.food_log_entries
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_quantity numeric := p_quantity;
begin
  perform private.require_uid();
  if v_quantity is null and p_portion_id is not null then
    select quantity into v_quantity from public.food_portions where id = p_portion_id and food_id = p_food_id;
  end if;

  return query
  insert into public.food_log_entries (logged_on, meal, food_id, portion_id, quantity, servings, source)
  select d, p_meal, p_food_id, p_portion_id, coalesce(v_quantity, 100), coalesce(p_servings, 1), coalesce(p_source, 'manual')
  from unnest(private.log_days(p_days)) as d
  returning *;
end
$$;

comment on function public.log_food(bigint, public.meal_type, numeric, numeric, bigint, date[], public.log_source) is
  'Logs a catalogue food on one or more days. quantity = g/ml of one serving (defaults to the portion size or 100), servings = count.';

create or replace function public.log_custom_meal(
  p_name text,
  p_meal public.meal_type,
  p_items jsonb,
  p_days date[] default null,
  p_save boolean default false,
  p_saved_meal_id bigint default null,
  p_source public.log_source default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_saved_meal_id bigint := p_saved_meal_id;
  v_source public.log_source := coalesce(
    p_source,
    case when p_saved_meal_id is null then 'custom_meal' else 'saved_meal' end::public.log_source
  );
  v_day date;
  v_group_id bigint;
  v_group_ids bigint[] := '{}';
begin
  perform private.require_uid();
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'p_items must be a non-empty JSON array' using errcode = '22023';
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
    insert into public.food_log_groups (logged_on, meal, name, saved_meal_id, source)
    values (v_day, p_meal, p_name, v_saved_meal_id, v_source)
    returning id into v_group_id;

    insert into public.food_log_entries (
      logged_on, meal, group_id, food_id, portion_id, quantity, servings, name, base_unit, nutrients, source
    )
    select
      v_day, p_meal, v_group_id,
      (i ->> 'food_id')::bigint,
      (i ->> 'portion_id')::bigint,
      coalesce((i ->> 'quantity')::numeric, 100),
      coalesce((i ->> 'servings')::numeric, 1),
      i ->> 'name',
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

comment on function public.log_custom_meal(text, public.meal_type, jsonb, date[], boolean, bigint, public.log_source) is
  'Logs a composed meal. p_items: [{food_id, quantity, servings?, portion_id?}] or, without food_id, [{name, quantity, base_unit?, nutrients}] where nutrients are for the whole item. p_save stores it in Moje jídla.';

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

  return public.log_custom_meal(v_name, p_meal, v_items, p_days, false, p_saved_meal_id, 'saved_meal');
end
$$;

create or replace function public.remove_last_water_entry(p_day date default null)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_day date := coalesce(p_day, private.user_today(v_uid));
  v_total integer;
begin
  delete from public.water_entries
  where id = (
    select id from public.water_entries
    where user_id = v_uid and logged_on = v_day
    order by created_at desc, id desc
    limit 1
  );
  select coalesce(sum(amount_ml), 0)::integer into v_total
  from public.water_entries where user_id = v_uid and logged_on = v_day;
  return v_total;
end
$$;

-- ---------------------------------------------------------------------------
-- Read RPCs: day overview, calendar, statistics, frequent foods, weight series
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
  v_water integer;
  v_glass integer;
begin
  v_target := public.get_nutrition_target(v_day);

  select jsonb_build_object(
    'energy_kcal', round(coalesce(sum(e.energy_kcal), 0), 1),
    'protein_g', round(coalesce(sum(e.protein_g), 0), 1),
    'carbs_g', round(coalesce(sum(e.carbs_g), 0), 1),
    'sugars_g', round(coalesce(sum(e.sugars_g), 0), 1),
    'fat_g', round(coalesce(sum(e.fat_g), 0), 1),
    'saturated_fat_g', round(coalesce(sum(e.saturated_fat_g), 0), 1),
    'fiber_g', round(coalesce(sum(e.fiber_g), 0), 1),
    'salt_g', round(coalesce(sum(e.salt_g), 0), 2),
    'nutrients', coalesce(private.sum_nutrients(e.nutrients), '{}'::jsonb)
  )
  into v_totals
  from public.food_log_entries e
  where e.user_id = v_uid and e.logged_on = v_day;

  with entries as (
    select e.*, jsonb_build_object(
      'type', 'entry', 'id', e.id, 'food_id', e.food_id, 'name', e.name, 'brand', e.brand, 'kind', e.kind,
      'base_unit', e.base_unit, 'portion_id', e.portion_id, 'portion_label', e.portion_label,
      'quantity', e.quantity, 'servings', e.servings, 'amount', e.amount, 'source', e.source,
      'energy_kcal', round(e.energy_kcal, 1), 'protein_g', round(e.protein_g, 1),
      'carbs_g', round(e.carbs_g, 1), 'fat_g', round(e.fat_g, 1)
    ) as item
    from public.food_log_entries e
    where e.user_id = v_uid and e.logged_on = v_day
  ),
  items as (
    select meal, created_at, item, energy_kcal from entries where group_id is null
    union all
    select g.meal, g.created_at,
      jsonb_build_object(
        'type', 'group', 'id', g.id, 'name', g.name, 'saved_meal_id', g.saved_meal_id, 'source', g.source,
        'energy_kcal', round(sum(en.energy_kcal), 1), 'protein_g', round(sum(en.protein_g), 1),
        'carbs_g', round(sum(en.carbs_g), 1), 'fat_g', round(sum(en.fat_g), 1),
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
           coalesce(jsonb_agg(i.item order by i.created_at) filter (where i.item is not null), '[]'::jsonb) as items
    from unnest(enum_range(null::public.meal_type)) as m (meal)
    left join items i on i.meal = m.meal
    group by m.meal
  )
  select jsonb_object_agg(meal, jsonb_build_object('energy_kcal', energy_kcal, 'items', items))
    into v_meals
  from meals;

  select coalesce(sum(amount_ml), 0)::integer into v_water
  from public.water_entries where user_id = v_uid and logged_on = v_day;
  select water_glass_ml into v_glass from public.profile_details where user_id = v_uid;

  return jsonb_build_object(
    'day', v_day,
    'target', case when v_target.id is null then null else jsonb_build_object(
      'energy_kcal', v_target.energy_kcal, 'protein_g', v_target.protein_g, 'carbs_g', v_target.carbs_g,
      'fat_g', v_target.fat_g, 'sugars_g', v_target.sugars_g, 'fiber_g', v_target.fiber_g,
      'saturated_fat_g', v_target.saturated_fat_g, 'salt_g', v_target.salt_g, 'water_ml', v_target.water_ml
    ) end,
    'totals', v_totals,
    'remaining', case when v_target.id is null then null else jsonb_build_object(
      'energy_kcal', round(v_target.energy_kcal - (v_totals ->> 'energy_kcal')::numeric, 1),
      'protein_g', round(v_target.protein_g - (v_totals ->> 'protein_g')::numeric, 1),
      'carbs_g', round(v_target.carbs_g - (v_totals ->> 'carbs_g')::numeric, 1),
      'fat_g', round(v_target.fat_g - (v_totals ->> 'fat_g')::numeric, 1)
    ) end,
    'meals', v_meals,
    'water', jsonb_build_object(
      'ml', v_water,
      'target_ml', coalesce(v_target.water_ml, 2500),
      'glass_ml', coalesce(v_glass, 250)
    )
  );
end
$$;

comment on function public.get_diary_day(date) is 'Daily diary: target, totals incl. all nutrients, remaining, per-meal items (entries and composed meals) and water.';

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
    (select coalesce(sum(w.amount_ml), 0)::integer from public.water_entries w
      where w.user_id = (select auth.uid()) and w.logged_on = d::date),
    (select we.weight_kg from public.weight_entries we
      where we.user_id = (select auth.uid()) and we.measured_on = d::date
      order by we.measured_at desc limit 1)
  from generate_series(p_from, least(p_to, p_from + 92), interval '1 day') as d
$$;

create or replace function public.get_nutrition_stats(p_from date, p_to date)
returns table (
  day date,
  energy_kcal numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  breakfast_kcal numeric,
  lunch_kcal numeric,
  dinner_kcal numeric,
  snack_kcal numeric,
  target_kcal integer,
  target_protein_g integer,
  target_carbs_g integer,
  target_fat_g integer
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
      sum(e.energy_kcal) as energy_kcal, sum(e.protein_g) as protein_g, sum(e.carbs_g) as carbs_g, sum(e.fat_g) as fat_g,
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
    round(coalesce(s.energy_kcal, 0), 1), round(coalesce(s.protein_g, 0), 1),
    round(coalesce(s.carbs_g, 0), 1), round(coalesce(s.fat_g, 0), 1),
    round(coalesce(s.breakfast_kcal, 0), 1), round(coalesce(s.lunch_kcal, 0), 1),
    round(coalesce(s.dinner_kcal, 0), 1), round(coalesce(s.snack_kcal, 0), 1),
    t.energy_kcal, t.protein_g, t.carbs_g, t.fat_g
  from days
  left join sums s on s.logged_on = days.day
  left join lateral public.get_nutrition_target(days.day) t on true
  order by days.day
$$;

comment on function public.get_nutrition_stats(date, date) is 'Per-day energy, macros and kcal per meal with the target valid that day (max 367 days).';

create or replace function public.get_frequent_foods(p_kind public.food_kind default null, p_limit integer default 10)
returns table (
  food_id bigint,
  name text,
  brand text,
  kind public.food_kind,
  base_unit public.base_unit,
  energy_kcal_per_100 numeric,
  last_quantity numeric,
  last_servings numeric,
  last_portion_id bigint,
  last_portion_label text,
  last_energy_kcal numeric,
  times_logged integer,
  last_logged_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.id, f.name, f.brand, f.kind, f.base_unit, f.energy_kcal,
         l.quantity, l.servings, l.portion_id, l.portion_label, round(l.energy_kcal, 1),
         c.times::integer, c.last_at
  from (
    select e.food_id, count(*) as times, max(e.created_at) as last_at
    from public.food_log_entries e
    where e.user_id = (select auth.uid()) and e.food_id is not null and e.created_at > now() - interval '90 days'
    group by e.food_id
  ) c
  join public.foods f on f.id = c.food_id and (p_kind is null or f.kind = p_kind)
  join lateral (
    select e.quantity, e.servings, e.portion_id, e.portion_label, e.energy_kcal
    from public.food_log_entries e
    where e.user_id = (select auth.uid()) and e.food_id = c.food_id
    order by e.created_at desc
    limit 1
  ) l on true
  order by c.times desc, c.last_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50)
$$;

create or replace function public.get_weight_series(p_from date default null, p_to date default null)
returns table (day date, weight_kg numeric, measurements integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (w.measured_on)
    w.measured_on, w.weight_kg,
    (count(*) over (partition by w.measured_on))::integer
  from public.weight_entries w
  where w.user_id = (select auth.uid())
    and (p_from is null or w.measured_on >= p_from)
    and (p_to is null or w.measured_on <= p_to)
  order by w.measured_on, w.measured_at desc
$$;

comment on function public.get_weight_series(date, date) is 'Chart series: the last measurement of each day.';

-- ---------------------------------------------------------------------------
-- Default daily plan (Mifflin-St Jeor; requires the personalization consent)
-- ---------------------------------------------------------------------------

create or replace function public.suggest_nutrition_targets()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_details public.profile_details;
  v_weight numeric;
  v_age integer;
  v_bmr numeric;
  v_kcal numeric;
  v_goal text;
  v_protein integer;
  v_fat integer;
begin
  select * into v_details from public.profile_details where user_id = v_uid;
  if not coalesce(v_details.personalization_consent, false) then
    raise exception 'Personalization consent is required'
      using errcode = '42501', hint = 'Insert a consent_events row (kind personalization, granted true) or set targets manually.';
  end if;

  select weight_kg into v_weight from public.weight_entries
  where user_id = v_uid order by measured_on desc, measured_at desc limit 1;
  v_age := private.current_age(v_details.age_years, v_details.age_recorded_on);

  if v_details.sex is null or v_age is null or v_details.height_cm is null or v_weight is null then
    raise exception 'Sex, age, height and a weight entry are required' using errcode = '22023';
  end if;

  v_bmr := 10 * v_weight + 6.25 * v_details.height_cm - 5 * v_age + case v_details.sex when 'male' then 5 else -161 end;
  v_kcal := v_bmr * case coalesce(v_details.activity_level, 'light')
    when 'sedentary' then 1.2
    when 'light' then 1.375
    when 'active' then 1.55
    else 1.725
  end;

  if 'lose_weight' = any (v_details.goals) then
    v_kcal := v_kcal * 0.8;
    v_goal := 'lose_weight';
  elsif 'gain_weight' = any (v_details.goals) or 'build_muscle' = any (v_details.goals) then
    v_kcal := v_kcal * 1.1;
    v_goal := 'gain_weight';
  else
    v_goal := 'maintain_weight';
  end if;

  v_kcal := greatest(1200, round(v_kcal / 50) * 50);
  v_protein := round(v_weight * 2);
  v_fat := round(v_weight);

  return jsonb_build_object(
    'energy_kcal', v_kcal::integer,
    'protein_g', v_protein,
    'fat_g', v_fat,
    'carbs_g', greatest(0, round((v_kcal - v_protein * 4 - v_fat * 9) / 4))::integer,
    'fiber_g', round(v_kcal / 1000 * 14)::integer,
    'sugars_g', round(v_kcal * 0.1 / 4)::integer,
    'saturated_fat_g', round(v_kcal * 0.1 / 9)::integer,
    'salt_g', 5,
    'water_ml', (round(v_weight * 35 / 50) * 50)::integer,
    'goal', v_goal,
    'basis', jsonb_build_object(
      'sex', v_details.sex, 'age', v_age, 'height_cm', v_details.height_cm, 'weight_kg', v_weight,
      'activity_level', coalesce(v_details.activity_level, 'light'), 'bmr_kcal', round(v_bmr)
    )
  );
end
$$;

comment on function public.suggest_nutrition_targets() is 'Mifflin-St Jeor × activity factor, -20 % to lose / +10 % to gain, protein 2 g/kg, fat 1 g/kg, carbs = rest.';

create or replace function public.apply_suggested_nutrition_targets(p_effective_from date default null)
returns public.nutrition_targets
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_suggestion jsonb := public.suggest_nutrition_targets();
  v_row public.nutrition_targets;
begin
  insert into public.nutrition_targets (
    user_id, effective_from, energy_kcal, protein_g, carbs_g, fat_g, sugars_g, fiber_g, saturated_fat_g, salt_g, water_ml, source
  ) values (
    v_uid, coalesce(p_effective_from, private.user_today(v_uid)),
    (v_suggestion ->> 'energy_kcal')::integer, (v_suggestion ->> 'protein_g')::integer,
    (v_suggestion ->> 'carbs_g')::integer, (v_suggestion ->> 'fat_g')::integer,
    (v_suggestion ->> 'sugars_g')::integer, (v_suggestion ->> 'fiber_g')::integer,
    (v_suggestion ->> 'saturated_fat_g')::integer, (v_suggestion ->> 'salt_g')::numeric,
    (v_suggestion ->> 'water_ml')::integer, 'suggested'
  )
  on conflict (user_id, effective_from) do update set
    energy_kcal = excluded.energy_kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g,
    fat_g = excluded.fat_g, sugars_g = excluded.sugars_g, fiber_g = excluded.fiber_g,
    saturated_fat_g = excluded.saturated_fat_g, salt_g = excluded.salt_g, water_ml = excluded.water_ml,
    source = excluded.source
  returning * into v_row;
  return v_row;
end
$$;

do $$
declare
  v_signature text;
begin
  foreach v_signature in array array[
    'public.log_food(bigint, public.meal_type, numeric, numeric, bigint, date[], public.log_source)',
    'public.log_custom_meal(text, public.meal_type, jsonb, date[], boolean, bigint, public.log_source)',
    'public.log_saved_meal(bigint, public.meal_type, date[], numeric)',
    'public.remove_last_water_entry(date)',
    'public.get_diary_day(date)',
    'public.get_diary_calendar(date, date)',
    'public.get_nutrition_stats(date, date)',
    'public.get_frequent_foods(public.food_kind, integer)',
    'public.get_weight_series(date, date)',
    'public.suggest_nutrition_targets()',
    'public.apply_suggested_nutrition_targets(date)'
  ] loop
    execute format('revoke execute on function %s from public, anon', v_signature);
    execute format('grant execute on function %s to authenticated', v_signature);
  end loop;
end
$$;
