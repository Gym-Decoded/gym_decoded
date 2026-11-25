create table food_import.reference_foods (
  run_id bigint not null references food_import.import_runs (id) on delete cascade,
  source_ref text not null check (source_ref ~ '^(bls4:[A-Z0-9]{7}|regional:[a-z0-9-]+)$'),
  name_cs text not null check (char_length(name_cs) between 1 and 200),
  name_de text,
  name_en text,
  categories text[] not null,
  kind public.food_kind not null default 'food',
  nutrients jsonb not null check (private.is_nutrient_map(nutrients) and nutrients ? 'energy-kcal'),
  portion_g numeric check (portion_g > 0 and portion_g <= 100000),
  portion_label text,
  image_url text check (image_url like 'https://upload.wikimedia.org/wikipedia/commons/%'),
  image_credit text,
  primary key (run_id, source_ref),
  check ((image_url is null) = (image_credit is null)),
  check ((portion_g is null) = (portion_label is null))
);

alter table food_import.reference_foods enable row level security;
revoke all on food_import.reference_foods from public, anon, authenticated, service_role;

grant select, insert, update on food_import.reference_foods to gym_catalog_importer;
create policy "Importer manages reference staging"
  on food_import.reference_foods for all to gym_catalog_importer
  using (true) with check (true);

comment on table food_import.reference_foods is
  'Staged generic food imports with original source names, Czech names, and per-100 g nutrients.';
