-- Gym Decoded – food catalogue: nutrient reference tree, foods (per 100 g / 100 ml), portions, search.

create type public.food_kind as enum ('food', 'drink');
create type public.food_source as enum ('off', 'system', 'user');
create type public.base_unit as enum ('g', 'ml');
create type public.portion_kind as enum ('package', 'serving', 'piece', 'custom');

-- ---------------------------------------------------------------------------
-- Nutrient reference (drives the "Sacharidy → z toho cukry" detail tree)
-- ---------------------------------------------------------------------------

create table public.nutrients (
  code text primary key,
  name_cs text not null,
  unit text not null,
  category text not null,
  parent_code text references public.nutrients (code),
  sort smallint not null,
  reference_intake numeric,
  grams_factor numeric not null default 1,
  constraint nutrients_code_format check (code ~ '^[a-z0-9-]+$'),
  constraint nutrients_unit check (unit in ('kcal', 'kJ', 'g', 'mg', 'µg')),
  constraint nutrients_category check (category in ('energy', 'macro', 'mineral', 'vitamin', 'other'))
);

comment on table public.nutrients is 'Nutrient codes (Open Food Facts naming), Czech label, display unit, hierarchy and EU reference intake (Reg. 1169/2011 Annex XIII). Values in foods.nutrients use this unit.';
comment on column public.nutrients.grams_factor is 'Multiply a value in grams by this factor to get the display unit (1 for g/kcal/kJ, 1000 for mg, 1e6 for µg).';

create index nutrients_parent_code_idx on public.nutrients (parent_code);

insert into public.nutrients (code, name_cs, unit, category, parent_code, sort, reference_intake, grams_factor) values
  ('energy-kcal', 'Energie', 'kcal', 'energy', null, 10, 2000, 1),
  ('energy-kj', 'Energie', 'kJ', 'energy', null, 11, 8400, 1),
  ('proteins', 'Bílkoviny', 'g', 'macro', null, 20, 50, 1),
  ('casein', 'Kasein', 'g', 'macro', 'proteins', 21, null, 1),
  ('carbohydrates', 'Sacharidy', 'g', 'macro', null, 30, 260, 1),
  ('sugars', 'z toho cukry', 'g', 'macro', 'carbohydrates', 31, 90, 1),
  ('added-sugars', 'přidané cukry', 'g', 'macro', 'sugars', 32, null, 1),
  ('sucrose', 'sacharóza', 'g', 'macro', 'sugars', 33, null, 1),
  ('glucose', 'glukóza', 'g', 'macro', 'sugars', 34, null, 1),
  ('fructose', 'fruktóza', 'g', 'macro', 'sugars', 35, null, 1),
  ('lactose', 'laktóza', 'g', 'macro', 'sugars', 36, null, 1),
  ('maltose', 'maltóza', 'g', 'macro', 'sugars', 37, null, 1),
  ('galactose', 'galaktóza', 'g', 'macro', 'sugars', 38, null, 1),
  ('starch', 'škrob', 'g', 'macro', 'carbohydrates', 39, null, 1),
  ('polyols', 'polyalkoholy', 'g', 'macro', 'carbohydrates', 40, null, 1),
  ('erythritol', 'erythritol', 'g', 'macro', 'polyols', 41, null, 1),
  ('fiber', 'Vláknina', 'g', 'macro', null, 50, null, 1),
  ('soluble-fiber', 'rozpustná vláknina', 'g', 'macro', 'fiber', 51, null, 1),
  ('insoluble-fiber', 'nerozpustná vláknina', 'g', 'macro', 'fiber', 52, null, 1),
  ('beta-glucan', 'beta-glukany', 'g', 'macro', 'fiber', 53, null, 1),
  ('fat', 'Tuky', 'g', 'macro', null, 60, 70, 1),
  ('saturated-fat', 'z toho nasycené mastné kyseliny', 'g', 'macro', 'fat', 61, 20, 1),
  ('butyric-acid', 'kyselina máselná', 'g', 'macro', 'saturated-fat', 62, null, 1),
  ('caproic-acid', 'kyselina kapronová', 'g', 'macro', 'saturated-fat', 63, null, 1),
  ('caprylic-acid', 'kyselina kaprylová', 'g', 'macro', 'saturated-fat', 64, null, 1),
  ('capric-acid', 'kyselina kaprinová', 'g', 'macro', 'saturated-fat', 65, null, 1),
  ('lauric-acid', 'kyselina laurová', 'g', 'macro', 'saturated-fat', 66, null, 1),
  ('myristic-acid', 'kyselina myristová', 'g', 'macro', 'saturated-fat', 67, null, 1),
  ('palmitic-acid', 'kyselina palmitová', 'g', 'macro', 'saturated-fat', 68, null, 1),
  ('stearic-acid', 'kyselina stearová', 'g', 'macro', 'saturated-fat', 69, null, 1),
  ('behenic-acid', 'kyselina behenová', 'g', 'macro', 'saturated-fat', 70, null, 1),
  ('monounsaturated-fat', 'mononenasycené mastné kyseliny', 'g', 'macro', 'fat', 71, null, 1),
  ('oleic-acid', 'kyselina olejová', 'g', 'macro', 'monounsaturated-fat', 72, null, 1),
  ('omega-9-fat', 'omega-9 mastné kyseliny', 'g', 'macro', 'monounsaturated-fat', 73, null, 1),
  ('polyunsaturated-fat', 'polynenasycené mastné kyseliny', 'g', 'macro', 'fat', 74, null, 1),
  ('omega-3-fat', 'omega-3 mastné kyseliny', 'g', 'macro', 'polyunsaturated-fat', 75, null, 1),
  ('alpha-linolenic-acid', 'kyselina alfa-linolenová (ALA)', 'g', 'macro', 'omega-3-fat', 76, null, 1),
  ('eicosapentaenoic-acid', 'kyselina eikosapentaenová (EPA)', 'g', 'macro', 'omega-3-fat', 77, null, 1),
  ('docosahexaenoic-acid', 'kyselina dokosahexaenová (DHA)', 'g', 'macro', 'omega-3-fat', 78, null, 1),
  ('omega-6-fat', 'omega-6 mastné kyseliny', 'g', 'macro', 'polyunsaturated-fat', 79, null, 1),
  ('linoleic-acid', 'kyselina linolová', 'g', 'macro', 'omega-6-fat', 80, null, 1),
  ('arachidonic-acid', 'kyselina arachidonová', 'g', 'macro', 'omega-6-fat', 81, null, 1),
  ('trans-fat', 'trans mastné kyseliny', 'g', 'macro', 'fat', 82, null, 1),
  ('cholesterol', 'Cholesterol', 'mg', 'macro', null, 85, null, 1000),
  ('salt', 'Sůl', 'g', 'macro', null, 90, 6, 1),
  ('sodium', 'Sodík', 'mg', 'mineral', null, 100, null, 1000),
  ('potassium', 'Draslík', 'mg', 'mineral', null, 101, 2000, 1000),
  ('chloride', 'Chloridy', 'mg', 'mineral', null, 102, 800, 1000),
  ('calcium', 'Vápník', 'mg', 'mineral', null, 103, 800, 1000),
  ('phosphorus', 'Fosfor', 'mg', 'mineral', null, 104, 700, 1000),
  ('magnesium', 'Hořčík', 'mg', 'mineral', null, 105, 375, 1000),
  ('iron', 'Železo', 'mg', 'mineral', null, 106, 14, 1000),
  ('zinc', 'Zinek', 'mg', 'mineral', null, 107, 10, 1000),
  ('copper', 'Měď', 'mg', 'mineral', null, 108, 1, 1000),
  ('manganese', 'Mangan', 'mg', 'mineral', null, 109, 2, 1000),
  ('fluoride', 'Fluoridy', 'mg', 'mineral', null, 110, 3.5, 1000),
  ('selenium', 'Selen', 'µg', 'mineral', null, 111, 55, 1000000),
  ('chromium', 'Chrom', 'µg', 'mineral', null, 112, 40, 1000000),
  ('molybdenum', 'Molybden', 'µg', 'mineral', null, 113, 50, 1000000),
  ('iodine', 'Jód', 'µg', 'mineral', null, 114, 150, 1000000),
  ('bicarbonate', 'Hydrogenuhličitany', 'mg', 'mineral', null, 115, null, 1000),
  ('sulphate', 'Sírany', 'mg', 'mineral', null, 116, null, 1000),
  ('vitamin-a', 'Vitamin A', 'µg', 'vitamin', null, 200, 800, 1000000),
  ('beta-carotene', 'beta-karoten', 'µg', 'vitamin', 'vitamin-a', 201, null, 1000000),
  ('vitamin-d', 'Vitamin D', 'µg', 'vitamin', null, 202, 5, 1000000),
  ('vitamin-d3', 'vitamin D3', 'µg', 'vitamin', 'vitamin-d', 203, null, 1000000),
  ('vitamin-e', 'Vitamin E', 'mg', 'vitamin', null, 204, 12, 1000),
  ('vitamin-k', 'Vitamin K', 'µg', 'vitamin', null, 205, 75, 1000000),
  ('phylloquinone', 'vitamin K1 (fylochinon)', 'µg', 'vitamin', 'vitamin-k', 206, null, 1000000),
  ('vitamin-c', 'Vitamin C', 'mg', 'vitamin', null, 207, 80, 1000),
  ('vitamin-b1', 'Thiamin (B1)', 'mg', 'vitamin', null, 208, 1.1, 1000),
  ('vitamin-b2', 'Riboflavin (B2)', 'mg', 'vitamin', null, 209, 1.4, 1000),
  ('vitamin-pp', 'Niacin (B3)', 'mg', 'vitamin', null, 210, 16, 1000),
  ('pantothenic-acid', 'Kyselina pantothenová (B5)', 'mg', 'vitamin', null, 211, 6, 1000),
  ('vitamin-b6', 'Vitamin B6', 'mg', 'vitamin', null, 212, 1.4, 1000),
  ('biotin', 'Biotin (B7)', 'µg', 'vitamin', null, 213, 50, 1000000),
  ('vitamin-b9', 'Kyselina listová (B9)', 'µg', 'vitamin', null, 214, 200, 1000000),
  ('vitamin-b12', 'Vitamin B12', 'µg', 'vitamin', null, 215, 2.5, 1000000),
  ('choline', 'Cholin', 'mg', 'other', null, 300, null, 1000),
  ('caffeine', 'Kofein', 'mg', 'other', null, 301, null, 1000),
  ('taurine', 'Taurin', 'mg', 'other', null, 302, null, 1000),
  ('creatine', 'Kreatin', 'g', 'other', null, 303, null, 1),
  ('carnitine', 'Karnitin', 'mg', 'other', null, 304, null, 1000),
  ('water', 'Voda', 'g', 'other', null, 305, null, 1);

alter table public.nutrients enable row level security;

create policy "Anyone can read nutrient definitions" on public.nutrients
  for select to anon, authenticated using (true);

revoke all on public.nutrients from anon, authenticated;
grant select on public.nutrients to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Nutrient JSON helpers. Values are non-negative numbers keyed by nutrients.code.
-- ---------------------------------------------------------------------------

create or replace function private.is_nutrient_map(p_value jsonb)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select jsonb_typeof(p_value) = 'object'
     and not jsonb_path_exists(p_value, '$.* ? (@.type() != "number" || @ < 0)')
$$;

create or replace function private.scale_nutrients(p_nutrients jsonb, p_factor numeric)
returns jsonb
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, round(value::numeric * p_factor, 4)), '{}'::jsonb)
  from jsonb_each_text(coalesce(p_nutrients, '{}'::jsonb))
$$;

create or replace function private.add_nutrients(p_a jsonb, p_b jsonb)
returns jsonb
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, total), '{}'::jsonb)
  from (
    select key, round(sum(value::numeric), 4) as total
    from (
      select * from jsonb_each_text(coalesce(p_a, '{}'::jsonb))
      union all
      select * from jsonb_each_text(coalesce(p_b, '{}'::jsonb))
    ) as pairs
    group by key
  ) as sums
$$;

create aggregate private.sum_nutrients(jsonb) (
  sfunc = private.add_nutrients,
  stype = jsonb,
  initcond = '{}'
);

grant execute on function private.is_nutrient_map(jsonb) to authenticated, service_role;
grant execute on function private.scale_nutrients(jsonb, numeric) to authenticated, service_role;
grant execute on function private.add_nutrients(jsonb, jsonb) to authenticated, service_role;
grant execute on function private.sum_nutrients(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Foods
-- ---------------------------------------------------------------------------

create table public.foods (
  id bigint generated always as identity primary key,
  source public.food_source not null default 'user',
  source_ref text,
  owner_id uuid default auth.uid() references public.profiles (id) on delete cascade,
  barcode text,
  name text not null,
  brand text,
  kind public.food_kind not null default 'food',
  base_unit public.base_unit not null default 'g',
  quantity_text text,
  image_url text,
  categories text[] not null default '{}',
  nutrition_prepared boolean not null default false,
  alcohol_vol_percent numeric(4, 1),
  nutrients jsonb not null default '{}'::jsonb,
  energy_kcal numeric generated always as ((nutrients ->> 'energy-kcal')::numeric) stored,
  protein_g numeric generated always as ((nutrients ->> 'proteins')::numeric) stored,
  carbs_g numeric generated always as ((nutrients ->> 'carbohydrates')::numeric) stored,
  sugars_g numeric generated always as ((nutrients ->> 'sugars')::numeric) stored,
  fat_g numeric generated always as ((nutrients ->> 'fat')::numeric) stored,
  saturated_fat_g numeric generated always as ((nutrients ->> 'saturated-fat')::numeric) stored,
  fiber_g numeric generated always as ((nutrients ->> 'fiber')::numeric) stored,
  salt_g numeric generated always as ((nutrients ->> 'salt')::numeric) stored,
  search_text text generated always as (private.normalize_search(name || ' ' || coalesce(brand, ''))) stored,
  popularity integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint foods_owner_matches_source check ((source = 'user') = (owner_id is not null)),
  constraint foods_source_ref_unique unique (source, source_ref),
  constraint foods_name_length check (char_length(name) between 1 and 200),
  constraint foods_barcode_format check (barcode ~ '^[0-9]{6,14}$'),
  constraint foods_nutrients_map check (private.is_nutrient_map(nutrients)),
  constraint foods_energy_required check (nutrients ? 'energy-kcal'),
  constraint foods_energy_range check ((nutrients ->> 'energy-kcal')::numeric <= 950),
  constraint foods_alcohol_range check (alcohol_vol_percent between 0 and 100)
);

comment on table public.foods is 'Food and drink catalogue. All nutrient values are per 100 g (base_unit g) or 100 ml (base_unit ml), units from public.nutrients.';
comment on column public.foods.nutrients is 'Every known nutrient per 100 base units, e.g. {"energy-kcal": 52, "sugars": 10.4, "vitamin-c": 4.6}.';

create index foods_search_text_idx on public.foods using gin (search_text extensions.gin_trgm_ops);
create index foods_barcode_idx on public.foods (barcode) where barcode is not null;
create index foods_owner_id_idx on public.foods (owner_id) where owner_id is not null;

create trigger foods_set_updated_at before update on public.foods
  for each row execute function private.set_updated_at();

alter table public.foods enable row level security;

create policy "Users can read catalogue foods and their own foods" on public.foods
  for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "Users can create their own foods" on public.foods
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and source = 'user');
create policy "Users can update their own foods" on public.foods
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and source = 'user');
create policy "Users can delete their own foods" on public.foods
  for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.foods from anon, authenticated;
grant select, delete on public.foods to authenticated;
grant insert (barcode, name, brand, kind, base_unit, quantity_text, image_url, nutrients, alcohol_vol_percent)
  on public.foods to authenticated;
grant update (barcode, name, brand, kind, base_unit, quantity_text, image_url, nutrients, alcohol_vol_percent)
  on public.foods to authenticated;

-- ---------------------------------------------------------------------------
-- Portions ("1 balení (130 g)", "Porce (30 g)", "1 kus (15 g)")
-- ---------------------------------------------------------------------------

create table public.food_portions (
  id bigint generated always as identity primary key,
  food_id bigint not null references public.foods (id) on delete cascade,
  kind public.portion_kind not null,
  label text not null,
  quantity numeric(9, 2) not null,
  source_label text,
  is_default boolean not null default false,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint food_portions_quantity check (quantity > 0 and quantity <= 100000),
  constraint food_portions_label_length check (char_length(label) between 1 and 80),
  constraint food_portions_unique unique (food_id, kind, quantity)
);

comment on column public.food_portions.quantity is 'Amount of one portion in the food''s base unit (g or ml).';

create unique index food_portions_one_default_idx on public.food_portions (food_id) where is_default;

alter table public.food_portions enable row level security;

create policy "Users can read portions of visible foods" on public.food_portions
  for select to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id));
create policy "Users can add portions to their own foods" on public.food_portions
  for insert to authenticated
  with check (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = (select auth.uid())));
create policy "Users can update portions of their own foods" on public.food_portions
  for update to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = (select auth.uid())));
create policy "Users can delete portions of their own foods" on public.food_portions
  for delete to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = (select auth.uid())));

revoke all on public.food_portions from anon, authenticated;
grant select, insert, update, delete on public.food_portions to authenticated;

-- ---------------------------------------------------------------------------
-- Search
-- ---------------------------------------------------------------------------

create or replace function public.search_foods(
  p_query text,
  p_kind public.food_kind default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns setof public.foods
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select private.normalize_search(trim(coalesce(p_query, ''))) as term
  ),
  words as (
    select array_agg(replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_')) as list
    from q, unnest(regexp_split_to_array(q.term, '\s+')) as w
    where w <> ''
  )
  select f.*
  from public.foods f, q, words
  where char_length(q.term) >= 2
    and (p_kind is null or f.kind = p_kind)
    and f.search_text like '%' || words.list[1] || '%'
    and not exists (
      select 1 from unnest(words.list) as w where f.search_text not like '%' || w || '%'
    )
  order by
    (f.owner_id is not null) desc,
    (f.search_text like q.term || '%') desc,
    extensions.word_similarity(q.term, f.search_text) desc,
    f.popularity desc,
    f.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

comment on function public.search_foods(text, public.food_kind, integer, integer) is 'Accent-insensitive search over name and brand; every word must match. Own foods first.';

revoke execute on function public.search_foods(text, public.food_kind, integer, integer) from public, anon;
grant execute on function public.search_foods(text, public.food_kind, integer, integer) to authenticated;

create or replace function public.get_food_by_barcode(p_barcode text)
returns setof public.foods
language sql
stable
security invoker
set search_path = ''
as $$
  select f.*
  from public.foods f
  where f.barcode = regexp_replace(coalesce(p_barcode, ''), '\D', '', 'g')
  order by (f.owner_id is not null) desc, f.popularity desc
  limit 1
$$;

revoke execute on function public.get_food_by_barcode(text) from public, anon;
grant execute on function public.get_food_by_barcode(text) to authenticated;
