-- Gym Decoded – keep the raw Open Food Facts dump out of the exposed API schema.

alter table public.food_products set schema food_import;

revoke all on schema food_import from public, anon, authenticated;
revoke all on all tables in schema food_import from public, anon, authenticated;
alter default privileges in schema food_import revoke all on tables from public, anon, authenticated;

comment on table food_import.food_products is 'Raw Open Food Facts JSONL import (one product per row). Source for public.foods; not exposed through the Data API.';
