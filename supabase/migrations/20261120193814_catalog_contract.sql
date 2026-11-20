-- Gym Decoded – catalogue contract for repeatable Open Food Facts imports (#9, #38, #41) and
-- separated import / audit roles (#2, #41).
--
-- * public.foods.id is the stable identifier used by the diary; imports upsert on (source, source_ref)
--   and never delete OFF rows. Products missing from a newer dump are retired (hidden from search),
--   so foreign keys and historical snapshots stay intact.
-- * food_import.import_runs is the report of every import: source, version, counts and reject reasons.

create table food_import.import_runs (
  id bigint generated always as identity primary key,
  source_name text not null,
  source_version text,
  source_sha256 text,
  scope text not null default 'czsk',
  status text not null default 'running',
  last_raw_id bigint not null default 0,
  rows_scanned bigint not null default 0,
  rows_matched bigint not null default 0,
  accepted bigint not null default 0,
  rejected bigint not null default 0,
  reject_reasons jsonb not null default '{}'::jsonb,
  inserted bigint not null default 0,
  updated bigint not null default 0,
  retired bigint not null default 0,
  portions bigint not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text,
  constraint import_runs_status check (status in ('running', 'extracted', 'validated', 'published', 'failed', 'rolled_back')),
  constraint import_runs_scope check (scope in ('czsk', 'all'))
);

comment on table food_import.import_runs is 'One row per catalogue import run (report for #38). Written only by the importer role.';

alter table food_import.import_runs enable row level security;
revoke all on food_import.import_runs from public, anon, authenticated;

alter table public.foods
  add column retired_at timestamptz,
  add column import_run_id bigint;

comment on column public.foods.retired_at is 'Set when an OFF product disappears from a newer dump; retired foods stay referenced by the diary but are not searchable.';
comment on column public.foods.import_run_id is 'food_import.import_runs.id of the run that last inserted or changed this product.';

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
    and char_length(q.term) <= 100
    and f.retired_at is null
    and (p_kind is null or f.kind = p_kind)
    and f.search_text like '%' || words.list[1] || '%'
    and not exists (
      select 1 from unnest(words.list[1:8]) as w where f.search_text not like '%' || w || '%'
    )
  order by
    (f.owner_id is not null) desc,
    (f.search_text like q.term || '%') desc,
    extensions.word_similarity(q.term, f.search_text) desc,
    f.popularity desc,
    f.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset least(greatest(coalesce(p_offset, 0), 0), 500)
$$;

comment on function public.search_foods(text, public.food_kind, integer, integer) is
  'Accent-insensitive search over name and brand of the CZ/SK catalogue and own foods; every word must match. Deterministic order (id tie-break), max 50 rows per page and 500 rows deep.';

-- EAN-13 / UPC-A: a 12-digit scan matches the 13-digit code with a leading zero and vice versa.
create or replace function public.get_food_by_barcode(p_barcode text)
returns setof public.foods
language sql
stable
security invoker
set search_path = ''
as $$
  with c as (select regexp_replace(coalesce(p_barcode, ''), '\D', '', 'g') as code)
  select f.*
  from public.foods f, c
  where char_length(c.code) between 6 and 14
    and f.retired_at is null
    and f.barcode in (
      c.code,
      case when char_length(c.code) = 12 then '0' || c.code end,
      case when char_length(c.code) = 13 and left(c.code, 1) = '0' then substr(c.code, 2) end
    )
  order by (f.owner_id is not null) desc, (f.barcode = c.code) desc, f.popularity desc, f.id
  limit 1
$$;

-- ---------------------------------------------------------------------------
-- Roles. Both are NOLOGIN; the VPS owner enables them with a password kept outside the repository:
--   alter role gym_auditor with login password '…';            -- read-only audit (#2, #41)
--   alter role gym_catalog_importer with login password '…';   -- catalogue import (#38)
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'gym_auditor') then
    create role gym_auditor nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'gym_catalog_importer') then
    create role gym_catalog_importer nologin noinherit;
  end if;
end
$$;

-- Auditor: every session is read-only with short timeouts; sees schemas, statistics and the
-- catalogue, but no personal tables (RLS is not bypassed and no grants exist on them).
alter role gym_auditor set default_transaction_read_only = on;
alter role gym_auditor set statement_timeout = '30s';
alter role gym_auditor set idle_in_transaction_session_timeout = '60s';
grant usage on schema public, food_import to gym_auditor;
grant select on public.foods, public.food_portions, public.nutrients, public.exercises, public.muscle_groups,
  public.equipment to gym_auditor;
grant select on food_import.food_products, food_import.checkpoint_v1, food_import.import_runs to gym_auditor;

create policy "Auditor reads the raw import" on food_import.food_products for select to gym_auditor using (true);
create policy "Auditor reads import runs" on food_import.import_runs for select to gym_auditor using (true);
create policy "Auditor reads catalogue foods" on public.foods for select to gym_auditor using (owner_id is null);
create policy "Auditor reads catalogue portions" on public.food_portions for select to gym_auditor
  using (exists (select 1 from public.foods f where f.id = food_id and f.owner_id is null));
create policy "Auditor reads nutrients" on public.nutrients for select to gym_auditor using (true);
create policy "Auditor reads system exercises" on public.exercises for select to gym_auditor using (owner_id is null);

-- Importer: writes only the catalogue (never user-owned rows) and the import schema.
alter role gym_catalog_importer set statement_timeout = '15min';
alter role gym_catalog_importer set lock_timeout = '5s';
grant usage, create on schema food_import to gym_catalog_importer;
grant usage on schema public to gym_catalog_importer;
grant select, insert, update, delete on all tables in schema food_import to gym_catalog_importer;
grant select, insert, update on public.foods, public.food_portions to gym_catalog_importer;
grant delete on public.food_portions to gym_catalog_importer;
grant select on public.nutrients to gym_catalog_importer;
grant usage on all sequences in schema food_import to gym_catalog_importer;
grant execute on function private.normalize_search(text) to gym_catalog_importer;
grant usage on schema private to gym_catalog_importer;
grant execute on function private.is_nutrient_map(jsonb), private.set_updated_at() to gym_catalog_importer;

create policy "Importer manages catalogue foods" on public.foods for all to gym_catalog_importer
  using (owner_id is null) with check (owner_id is null and source in ('off', 'system'));
create policy "Importer manages catalogue portions" on public.food_portions for all to gym_catalog_importer
  using (exists (select 1 from public.foods f where f.id = food_id and f.owner_id is null))
  with check (exists (select 1 from public.foods f where f.id = food_id and f.owner_id is null));
create policy "Importer manages the raw import" on food_import.food_products for all to gym_catalog_importer
  using (true) with check (true);
create policy "Importer manages import runs" on food_import.import_runs for all to gym_catalog_importer
  using (true) with check (true);
