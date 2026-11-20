-- Gym Decoded – repeatable Open Food Facts catalogue import (#38, #41).
--
-- Loads only functions and staging tables into the private food_import schema; running this file
-- changes no catalogue data. Requires migration 20261120193814_catalog_contract (import_runs, roles).
-- Run as the VPS owner or as gym_catalog_importer with psql, never from the browser or the API.
--
-- Source: the OFF JSONL dump (https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz,
-- ODbL) loaded one product per row into food_import.food_products (id bigint, data jsonb). Load a new
-- dump into that table streaming (e.g. `gzip -dc dump.jsonl.gz | psql -c "\copy …"`), never in RAM.
--
-- One run:
--   insert into food_import.import_runs (source_name, source_version, source_sha256, scope)
--     values ('openfoodfacts-products.jsonl.gz', '2026-11-17', '<sha256>', 'czsk') returning id;
--   call food_import.extract(<run>, 20000);         -- resumable; re-run after an interruption
--   select food_import.validate(<run>);             -- report; refuses a catalogue that shrank > 10 %
--   select food_import.publish(<run>);              -- one transaction: upsert, retire missing, portions
--   select food_import.rollback(<run>);             -- only if the published result must be reverted
--
-- Guarantees: public.foods.id never changes for a given OFF code (upsert on source + source_ref);
-- OFF rows are never deleted, products missing from the new dump get retired_at (hidden from search);
-- diary rows keep their own nutrient snapshot, so no publication or rollback rewrites history.
-- Values are stored per 100 g / 100 ml in public.nutrients display units; g and ml are never converted.
--
-- Load on the shared VPS: extract() commits every batch (default 20 000 raw rows ≈ 160 MB of JSON);
-- schedule it outside peak hours and watch pg_stat_activity. publish() touches only CZ/SK rows
-- (~20 000) and runs in seconds.

-- 1. Helpers -----------------------------------------------------------------
create or replace function food_import.num(p_value jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_value) = 'number' then p_value::text::numeric
    when jsonb_typeof(p_value) = 'string' and btrim(p_value #>> '{}') ~ '^-?[0-9]+([.,][0-9]+)?$'
      then replace(btrim(p_value #>> '{}'), ',', '.')::numeric
  end
$$;

create or replace function food_import.to_grams(p_value numeric, p_unit text)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case lower(coalesce(p_unit, 'g'))
    when 'g' then p_value
    when 'mg' then p_value / 1000
    when 'µg' then p_value / 1000000
    when 'μg' then p_value / 1000000
    when 'mcg' then p_value / 1000000
    when 'kcal' then p_value
    when 'kj' then p_value
  end
$$;

-- Per-100 nutrient map in public.nutrients display units. Prefers the new aggregated nutrition set,
-- falls back to the legacy nutriments *_100g fields and drops physically impossible values.
create or replace function food_import.off_nutrients(p_data jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_agg jsonb := coalesce(p_data -> 'nutrition' -> 'aggregated_set' -> 'nutrients', '{}'::jsonb);
  v_legacy jsonb := coalesce(p_data -> 'nutriments', '{}'::jsonb);
  v_out jsonb := '{}'::jsonb;
  v_grams numeric;
  v_kcal numeric;
  v_kj numeric;
  r record;
begin
  v_kcal := coalesce(food_import.num(v_agg -> 'energy-kcal' -> 'value'), food_import.num(v_legacy -> 'energy-kcal_100g'));
  v_kj := coalesce(
    food_import.num(v_agg -> 'energy-kj' -> 'value'),
    case when lower(v_agg -> 'energy' ->> 'unit') = 'kj' then food_import.num(v_agg -> 'energy' -> 'value') end,
    food_import.num(v_legacy -> 'energy-kj_100g'),
    food_import.num(v_legacy -> 'energy_100g')
  );
  v_kcal := coalesce(v_kcal, round(v_kj / 4.184, 1));
  v_kj := coalesce(v_kj, round(v_kcal * 4.184, 1));

  if v_kcal is null or v_kcal < 0 or v_kcal > 950 then
    return null;
  end if;

  v_out := jsonb_build_object('energy-kcal', round(v_kcal, 1), 'energy-kj', round(v_kj, 1));

  for r in
    select code, grams_factor, category, reference_intake from public.nutrients where category <> 'energy'
  loop
    v_grams := coalesce(
      food_import.to_grams(food_import.num(v_agg -> r.code -> 'value'), v_agg -> r.code ->> 'unit'),
      food_import.num(v_legacy -> (r.code || '_100g'))
    );
    -- Zero micronutrients are form placeholders in OFF, and values above 100x the reference intake are unit typos.
    if v_grams is not null and v_grams >= 0 and v_grams <= 100
       and (r.category = 'macro' or v_grams > 0)
       and (r.reference_intake is null or v_grams * r.grams_factor <= r.reference_intake * 100) then
      v_out := v_out || jsonb_build_object(r.code, round(v_grams * r.grams_factor, 4));
    end if;
  end loop;

  if not v_out ? 'salt' and v_out ? 'sodium' then
    v_out := v_out || jsonb_build_object('salt', round((v_out ->> 'sodium')::numeric * 2.5 / 1000, 4));
  end if;
  if not v_out ? 'sodium' and v_out ? 'salt' then
    v_out := v_out || jsonb_build_object('sodium', round((v_out ->> 'salt')::numeric * 400, 4));
  end if;
  if (v_out ->> 'sugars')::numeric > coalesce((v_out ->> 'carbohydrates')::numeric, 100) + 0.5 then
    v_out := v_out - 'sugars';
  end if;
  if (v_out ->> 'saturated-fat')::numeric > coalesce((v_out ->> 'fat')::numeric, 100) + 0.5 then
    v_out := v_out - 'saturated-fat';
  end if;
  if coalesce((v_out ->> 'proteins')::numeric, 0) + coalesce((v_out ->> 'carbohydrates')::numeric, 0)
     + coalesce((v_out ->> 'fat')::numeric, 0) > 105 then
    return null;
  end if;

  return v_out;
end
$$;

create or replace function food_import.off_image_url(p_data jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  with front as (
    select key as lang, value ->> 'rev' as rev
    from jsonb_each(coalesce(p_data -> 'images' -> 'selected' -> 'front', '{}'::jsonb))
    order by (key = coalesce(p_data ->> 'lang', 'cs')) desc, (key = 'cs') desc, key
    limit 1
  ),
  code as (
    select case
      when char_length(p_data ->> 'code') > 8 then
        regexp_replace(lpad(p_data ->> 'code', 13, '0'), '^(\d{3})(\d{3})(\d{3})(\d+)$', '\1/\2/\3/\4')
      else p_data ->> 'code'
    end as path
  )
  select 'https://images.openfoodfacts.org/images/products/' || code.path || '/front_' || front.lang || '.' || front.rev || '.400.jpg'
  from front, code
  where front.rev ~ '^\d+$'
$$;

create or replace function food_import.format_amount(p_value numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(trim_scale(round(p_value, 1))::text, '.', ',')
$$;

-- 2. Staging -----------------------------------------------------------------

create table if not exists food_import.import_staging (
  run_id bigint not null references food_import.import_runs (id) on delete cascade,
  raw_id bigint not null,
  code text not null,
  data jsonb not null,
  primary key (run_id, code)
);

alter table food_import.import_staging enable row level security;
revoke all on food_import.import_staging from public, anon, authenticated;

-- Snapshot of the OFF catalogue rows taken right before a run is published (rollback source).
create table if not exists food_import.foods_backup (
  run_id bigint not null references food_import.import_runs (id) on delete cascade,
  food_id bigint not null,
  row jsonb not null,
  primary key (run_id, food_id)
);

alter table food_import.foods_backup enable row level security;
revoke all on food_import.foods_backup from public, anon, authenticated;

-- 3. Extraction: resumable batches over the raw dump --------------------------
-- Reads raw rows with id > last_raw_id in batches, keeps products in scope (CZ/SK by default),
-- commits after every batch and records progress in the run, so an interrupted run continues
-- where it stopped. Duplicate codes keep the newest raw row.

-- No `set search_path` clause: PostgreSQL forbids COMMIT in procedures that have one. Every object
-- below is schema-qualified instead.
create or replace procedure food_import.extract(p_run_id bigint, p_batch integer default 20000, p_max_batches integer default null)
language plpgsql
as $$
declare
  v_run food_import.import_runs;
  v_last bigint;
  v_scanned bigint;
  v_matched bigint;
  v_batches integer := 0;
begin
  loop
    select * into v_run from food_import.import_runs where id = p_run_id for update;
    if not found or v_run.status not in ('running', 'extracted') then
      raise exception 'Run % is not running', p_run_id;
    end if;

    with batch as (
      select p.id, p.data from food_import.food_products p
      where p.id > v_run.last_raw_id
      order by p.id
      limit greatest(p_batch, 1)
    ),
    matched as (
      insert into food_import.import_staging (run_id, raw_id, code, data)
      select p_run_id, b.id, b.data ->> 'code', b.data
      from batch b
      where b.data ->> 'code' is not null
        and (v_run.scope = 'all' or b.data -> 'countries_tags' ?| array['en:czech-republic', 'en:slovakia'])
      on conflict (run_id, code) do update set raw_id = excluded.raw_id, data = excluded.data
        where excluded.raw_id > food_import.import_staging.raw_id
      returning 1
    )
    select (select max(id) from batch), (select count(*) from batch), (select count(*) from matched)
      into v_last, v_scanned, v_matched;

    if v_last is null then
      update food_import.import_runs set status = 'extracted' where id = p_run_id;
      commit;
      exit;
    end if;

    update food_import.import_runs
       set last_raw_id = v_last, rows_scanned = rows_scanned + v_scanned, rows_matched = rows_matched + v_matched
     where id = p_run_id;
    commit;

    v_batches := v_batches + 1;
    exit when p_max_batches is not null and v_batches >= p_max_batches;
  end loop;
end
$$;

-- 4. Validation: counts accepted / rejected rows with reasons; nothing is published yet ----------

create or replace function food_import.candidate_foods(p_run_id bigint)
returns table (code text, raw_id bigint, data jsonb, name text, brand text, kind public.food_kind,
               per text, alcohol numeric, nutrients jsonb, reject_reason text)
language sql
stable
set search_path = ''
as $$
  select s.code, s.raw_id, s.data, x.name, x.brand, x.kind, x.per, x.alcohol, x.nutrients,
    case
      when x.name is null then 'missing_name'
      when x.nutrients is null then 'invalid_nutrition'
    end
  from food_import.import_staging s
  cross join lateral (
    select
      left(coalesce(
        nullif(btrim(s.data ->> 'product_name_cs'), ''),
        nullif(btrim(s.data ->> 'product_name_sk'), ''),
        nullif(btrim(s.data ->> 'product_name'), ''),
        nullif(btrim(s.data ->> 'generic_name_cs'), ''),
        nullif(btrim(s.data ->> 'generic_name'), '')
      ), 200) as name,
      nullif(btrim(split_part(s.data ->> 'brands', ',', 1)), '') as brand,
      case
        when s.data -> 'categories_tags' ? 'en:beverages'
          or s.data -> 'nutrition' -> 'aggregated_set' ->> 'per' = '100ml' then 'drink'
        else 'food'
      end::public.food_kind as kind,
      s.data -> 'nutrition' -> 'aggregated_set' ->> 'per' as per,
      coalesce(
        food_import.num(s.data -> 'nutrition' -> 'aggregated_set' -> 'nutrients' -> 'alcohol' -> 'value'),
        food_import.num(s.data -> 'nutriments' -> 'alcohol_100g')
      ) as alcohol,
      food_import.off_nutrients(s.data) as nutrients
  ) x
  where s.run_id = p_run_id
$$;

create or replace function food_import.validate(p_run_id bigint, p_min_ratio numeric default 0.9)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_accepted bigint;
  v_rejected bigint;
  v_reasons jsonb;
  v_active bigint;
  v_status text;
begin
  select count(*) filter (where reject_reason is null), count(*) filter (where reject_reason is not null)
    into v_accepted, v_rejected
  from food_import.candidate_foods(p_run_id);

  select coalesce(jsonb_object_agg(reject_reason, n), '{}'::jsonb) into v_reasons
  from (
    select reject_reason, count(*) as n from food_import.candidate_foods(p_run_id)
    where reject_reason is not null group by reject_reason
  ) r;

  select count(*) into v_active from public.foods where source = 'off' and retired_at is null;
  v_status := case when v_accepted > 0 and v_accepted >= v_active * p_min_ratio then 'validated' else 'failed' end;

  update food_import.import_runs
     set accepted = v_accepted, rejected = v_rejected, reject_reasons = v_reasons, status = v_status,
         notes = case when v_status = 'failed'
           then format('Accepted %s products, below %s of the %s active ones; pass a lower p_min_ratio only after review.', v_accepted, p_min_ratio, v_active)
           else notes end
   where id = p_run_id and status = 'extracted';
  if not found then
    raise exception 'Run % must be extracted before validation', p_run_id;
  end if;

  return jsonb_build_object('run_id', p_run_id, 'status', v_status, 'accepted', v_accepted, 'rejected', v_rejected,
                            'reject_reasons', v_reasons, 'currently_active', v_active);
end
$$;

-- 5. Publication: one transaction; stable ids, no deletes, missing products are retired ---------

create or replace function food_import.publish(p_run_id bigint, p_retire_missing boolean default true)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_inserted bigint;
  v_updated bigint;
  v_retired bigint := 0;
  v_portions bigint;
begin
  perform 1 from food_import.import_runs where id = p_run_id and status = 'validated' for update;
  if not found then
    raise exception 'Run % must be validated before publication', p_run_id;
  end if;

  insert into food_import.foods_backup (run_id, food_id, row)
  select p_run_id, f.id, to_jsonb(f) from public.foods f where f.source = 'off'
  on conflict do nothing;

  with upserted as (
    insert into public.foods (
      source, source_ref, owner_id, barcode, name, brand, kind, base_unit, quantity_text, image_url,
      categories, nutrition_prepared, alcohol_vol_percent, nutrients, popularity, import_run_id, retired_at
    )
    select
      'off', c.code, null, case when c.code ~ '^[0-9]{6,14}$' then c.code end, c.name, c.brand, c.kind,
      case when c.per = '100ml' or (c.kind = 'drink' and c.data ->> 'product_quantity_unit' = 'ml') then 'ml' else 'g' end::public.base_unit,
      nullif(btrim(c.data ->> 'quantity'), ''),
      food_import.off_image_url(c.data),
      coalesce(array(select jsonb_array_elements_text(c.data -> 'categories_tags') limit 30), '{}'),
      coalesce(c.data -> 'nutrition' -> 'aggregated_set' ->> 'preparation' = 'prepared', false),
      case when c.alcohol between 0 and 100 then round(c.alcohol, 1) end,
      c.nutrients,
      coalesce(food_import.num(c.data -> 'unique_scans_n'), food_import.num(c.data -> 'scans_n'), 0)::integer,
      p_run_id, null
    from food_import.candidate_foods(p_run_id) c
    where c.reject_reason is null
    on conflict (source, source_ref) do update set
      barcode = excluded.barcode, name = excluded.name, brand = excluded.brand, kind = excluded.kind,
      base_unit = excluded.base_unit, quantity_text = excluded.quantity_text, image_url = excluded.image_url,
      categories = excluded.categories, nutrition_prepared = excluded.nutrition_prepared,
      alcohol_vol_percent = excluded.alcohol_vol_percent, nutrients = excluded.nutrients,
      popularity = excluded.popularity, import_run_id = excluded.import_run_id, retired_at = null
    returning (xmax = 0) as inserted
  )
  select count(*) filter (where inserted), count(*) filter (where not inserted) into v_inserted, v_updated from upserted;

  if p_retire_missing then
    update public.foods f set retired_at = now()
    where f.source = 'off' and f.retired_at is null
      and not exists (select 1 from food_import.import_staging s where s.run_id = p_run_id and s.code = f.source_ref);
    get diagnostics v_retired = row_count;
  end if;

  with src as (
    select f.id as food_id, f.base_unit,
           c.data -> 'product_quantity' as product_quantity, c.data ->> 'product_quantity_unit' as product_quantity_unit,
           c.data -> 'serving_quantity' as serving_quantity, c.data ->> 'serving_quantity_unit' as serving_quantity_unit,
           c.data ->> 'serving_size' as serving_size, c.data ->> 'quantity' as quantity_text
    from food_import.candidate_foods(p_run_id) c
    join public.foods f on f.source = 'off' and f.source_ref = c.code
    where c.reject_reason is null
  ),
  candidates as (
    select food_id, 'package'::public.portion_kind as kind, food_import.num(product_quantity) as quantity,
           coalesce(nullif(product_quantity_unit, ''), base_unit::text) as unit, nullif(btrim(quantity_text), '') as source_label, 2 as sort
    from src
    union all
    select food_id, 'serving', food_import.num(serving_quantity),
           coalesce(nullif(serving_quantity_unit, ''), base_unit::text), nullif(btrim(serving_size), ''), 0
    from src
    union all
    select food_id, 'piece',
           replace((regexp_match(quantity_text, '(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(g|ml)', 'i'))[2], ',', '.')::numeric,
           lower((regexp_match(quantity_text, '(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(g|ml)', 'i'))[3]),
           nullif(btrim(quantity_text), ''), 1
    from src
    where quantity_text ~* '\d+\s*[x×]\s*\d+([.,]\d+)?\s*(g|ml)'
  ),
  valid as (
    select distinct on (food_id, kind, round(quantity, 2))
      food_id, kind, round(quantity, 2) as quantity, unit, source_label, sort
    from candidates
    -- g and ml are never converted into each other: a portion must use the food's base unit.
    where quantity > 0 and quantity <= 20000 and unit in ('g', 'ml')
      and unit = (select f.base_unit::text from public.foods f where f.id = candidates.food_id)
    order by food_id, kind, round(quantity, 2)
  ),
  ins as (
    insert into public.food_portions (food_id, kind, label, quantity, source_label, is_default, sort)
    select v.food_id, v.kind,
      case v.kind
        when 'package' then '1 balení (' || food_import.format_amount(v.quantity) || ' ' || v.unit || ')'
        when 'serving' then 'Porce (' || food_import.format_amount(v.quantity) || ' ' || v.unit || ')'
        else '1 kus (' || food_import.format_amount(v.quantity) || ' ' || v.unit || ')'
      end,
      v.quantity, left(v.source_label, 120),
      row_number() over (partition by v.food_id order by v.sort) = 1 and not (v.kind = 'package' and v.quantity > 1000),
      v.sort
    from valid v
    on conflict (food_id, kind, quantity) do update set label = excluded.label, source_label = excluded.source_label
    returning 1
  )
  select count(*) into v_portions from ins;

  update food_import.import_runs
     set status = 'published', inserted = v_inserted, updated = v_updated, retired = v_retired,
         portions = v_portions, finished_at = now()
   where id = p_run_id;

  return jsonb_build_object('run_id', p_run_id, 'inserted', v_inserted, 'updated', v_updated,
                            'retired', v_retired, 'portions', v_portions);
end
$$;

-- 6. Rollback: restores the catalogue values from the pre-publication snapshot. Products first
-- inserted by the run are retired (not deleted) because diary rows may already reference them.

create or replace function food_import.rollback(p_run_id bigint)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_restored bigint;
  v_retired bigint;
begin
  perform 1 from food_import.import_runs where id = p_run_id and status = 'published' for update;
  if not found then
    raise exception 'Only a published run can be rolled back';
  end if;

  update public.foods f set
    barcode = b.row ->> 'barcode', name = b.row ->> 'name', brand = b.row ->> 'brand',
    kind = (b.row ->> 'kind')::public.food_kind, base_unit = (b.row ->> 'base_unit')::public.base_unit,
    quantity_text = b.row ->> 'quantity_text', image_url = b.row ->> 'image_url',
    categories = array(select jsonb_array_elements_text(b.row -> 'categories')),
    nutrition_prepared = (b.row ->> 'nutrition_prepared')::boolean,
    alcohol_vol_percent = (b.row ->> 'alcohol_vol_percent')::numeric,
    nutrients = b.row -> 'nutrients', popularity = (b.row ->> 'popularity')::integer,
    import_run_id = (b.row ->> 'import_run_id')::bigint, retired_at = (b.row ->> 'retired_at')::timestamptz
  from food_import.foods_backup b
  where b.run_id = p_run_id and b.food_id = f.id;
  get diagnostics v_restored = row_count;

  update public.foods f set retired_at = now()
  where f.source = 'off' and f.import_run_id = p_run_id and f.retired_at is null
    and not exists (select 1 from food_import.foods_backup b where b.run_id = p_run_id and b.food_id = f.id);
  get diagnostics v_retired = row_count;

  update food_import.import_runs set status = 'rolled_back', notes = coalesce(notes || ' ', '') || 'Rolled back ' || now()
  where id = p_run_id;
  return jsonb_build_object('run_id', p_run_id, 'restored', v_restored, 'retired_new', v_retired);
end
$$;

-- Housekeeping after a successful publication (staging of older runs can be large):
--   delete from food_import.import_staging where run_id < <current run>;
--   delete from food_import.foods_backup where run_id < <previous run>;
