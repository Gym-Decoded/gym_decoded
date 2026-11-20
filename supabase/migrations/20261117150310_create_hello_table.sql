-- Gym Decoded – baseline that existed on the VPS before the first tracked schema migration.
--
-- Production recorded only the `hello` table under this version; the raw Open Food Facts
-- import (`public.food_products`, ~4.9M rows) and its checkpoint were loaded manually
-- outside of migrations. They are recreated empty here so that a fresh database
-- (local stack, CI, staging, restore drill) reaches the same schema as production.
-- This file is never re-run on production, where these objects already exist.

create table public.hello (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);

alter table public.hello enable row level security;

create schema if not exists food_import;

create table if not exists public.food_products (
  id bigint primary key,
  data jsonb not null,
  source_json text
);

alter table public.food_products enable row level security;

create table if not exists food_import.checkpoint_v1 (
  singleton boolean primary key default true,
  sha256 text not null,
  last_line bigint not null default 0,
  products bigint not null default 0,
  complete boolean not null default false
);

-- CZ/SK subset staged from the raw dump during the first import (29 681 rows on the VPS).
create table if not exists food_import.czsk_raw (
  id bigint primary key,
  data jsonb not null
);
