-- Public status page history (#37, #49): results of the external production smoke check, one row per component and run.
--
-- The check runs outside the VPS (GitHub Actions) and writes with the publishable key plus an ingest token, so the
-- history survives on the server while the status page itself is hosted elsewhere. When the server was unreachable,
-- the next successful run backfills that run as a failure from the GitHub run history.
--
-- `anon` has no access to `private`, so the SECURITY DEFINER code lives in its own unexposed schema `status`, where
-- the API roles may only execute the two functions behind the public SECURITY INVOKER wrappers.

create schema if not exists status;
comment on schema status is
  'Status page history. Not exposed by the API; reachable only through record_status_checks and get_status_history.';

revoke all on schema status from public;
grant usage on schema status to anon, authenticated, service_role;

create table status.checks (
  id bigint generated always as identity primary key,
  run_id bigint not null,
  component text not null check (component in ('web', 'auth', 'catalog', 'diary', 'ai')),
  ok boolean not null,
  latency_ms integer check (latency_ms between 0 and 600000),
  detail text check (char_length(detail) <= 200),
  source text not null default 'smoke' check (source in ('smoke', 'backfill')),
  checked_at timestamptz not null default now(),
  unique (run_id, component)
);

comment on table status.checks is
  'One external check of one status page component; run_id is the GitHub Actions run of production-smoke.';

create index checks_checked_at_idx on status.checks (checked_at);

create table status.ingest_keys (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  label text not null,
  created_at timestamptz not null default now()
);

comment on table status.ingest_keys is
  'SHA-256 (hex) of tokens allowed to record status checks; the token itself lives only in the CI secret.';

alter table status.checks enable row level security;
alter table status.ingest_keys enable row level security;
revoke all on all tables in schema status from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Writes: only with a known ingest token
-- ---------------------------------------------------------------------------

create or replace function status.record_checks(
  p_token text,
  p_run_id bigint,
  p_checked_at timestamptz,
  p_results jsonb,
  p_source text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  if p_token is null or not exists (
    select 1 from status.ingest_keys k where k.key_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ) then
    raise exception 'invalid status ingest token' using errcode = '42501';
  end if;

  if p_source is null or p_source not in ('smoke', 'backfill') then
    raise exception 'unknown source %', p_source using errcode = '22023';
  end if;
  if p_run_id is null or p_checked_at is null
     or p_checked_at > now() + interval '5 minutes' or p_checked_at < now() - interval '30 days' then
    raise exception 'run id and a recent check time are required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_results) is distinct from 'array' or jsonb_array_length(p_results) not between 1 and 10 then
    raise exception 'results must be an array of 1 to 10 components' using errcode = '22023';
  end if;

  -- A backfilled run marks components as unreachable only when that run could not store anything itself.
  if p_source = 'backfill' and exists (select 1 from status.checks c where c.run_id = p_run_id) then
    return 0;
  end if;

  insert into status.checks (run_id, component, ok, latency_ms, detail, source, checked_at)
  select p_run_id, r.component, r.ok, r.latency_ms, left(r.detail, 200), p_source, p_checked_at
  from jsonb_to_recordset(p_results) as r(component text, ok boolean, latency_ms integer, detail text)
  on conflict (run_id, component) do nothing;
  get diagnostics v_inserted = row_count;

  delete from status.checks c where c.checked_at < now() - interval '400 days';

  return v_inserted;
end
$$;

-- ---------------------------------------------------------------------------
-- Reads: daily counts per component (Prague days), public by design
-- ---------------------------------------------------------------------------

create or replace function status.history(p_days integer)
returns table (day date, component text, checks integer, failures integer, last_checked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (c.checked_at at time zone 'Europe/Prague')::date,
    c.component,
    count(*)::integer,
    (count(*) filter (where not c.ok))::integer,
    max(c.checked_at)
  from status.checks c
  where c.checked_at >= (
    date_trunc('day', now() at time zone 'Europe/Prague')
    - make_interval(days => least(greatest(coalesce(p_days, 90), 1), 400) - 1)
  ) at time zone 'Europe/Prague'
  group by 1, 2
  order by 1, 2
$$;

revoke execute on all functions in schema status from public, anon, authenticated;
grant execute on function status.record_checks(text, bigint, timestamptz, jsonb, text) to anon, authenticated;
grant execute on function status.history(integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public API
-- ---------------------------------------------------------------------------

create or replace function public.record_status_checks(
  p_token text,
  p_run_id bigint,
  p_checked_at timestamptz,
  p_results jsonb,
  p_source text default 'smoke'
)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select status.record_checks(p_token, p_run_id, p_checked_at, p_results, p_source)
$$;

comment on function public.record_status_checks(text, bigint, timestamptz, jsonb, text) is
  'Stores one production-smoke run: results = [{component, ok, latency_ms, detail}]. Requires the ingest token.';

create or replace function public.get_status_history(p_days integer default 90)
returns table (day date, component text, checks integer, failures integer, last_checked_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select h.day, h.component, h.checks, h.failures, h.last_checked_at from status.history(p_days) h
$$;

comment on function public.get_status_history(integer) is
  'Daily external check counts per status page component for the last p_days Prague days (max 400).';

revoke execute on function public.record_status_checks(text, bigint, timestamptz, jsonb, text) from public;
revoke execute on function public.get_status_history(integer) from public;
grant execute on function public.record_status_checks(text, bigint, timestamptz, jsonb, text) to anon, authenticated;
grant execute on function public.get_status_history(integer) to anon, authenticated;
