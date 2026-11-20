-- Gym Decoded – seed data: system exercise catalogue, shop catalogue (Figma "Obchod / Oblečení"), checkout options.

-- ---------------------------------------------------------------------------
-- Exercises (owner_id null = available to everyone)
-- ---------------------------------------------------------------------------

insert into public.exercises (owner_id, slug, name, muscle_group, secondary_muscle_groups, equipment, met) values
  (null, 'squat-bodyweight', 'Dřep', 'legs', '{glutes}', 'bodyweight', 5.0),
  (null, 'back-squat', 'Dřep s velkou činkou', 'legs', '{glutes,core}', 'barbell', 6.0),
  (null, 'front-squat', 'Přední dřep', 'legs', '{glutes,core}', 'barbell', 6.0),
  (null, 'goblet-squat', 'Goblet dřep', 'legs', '{glutes}', 'kettlebell', 5.5),
  (null, 'leg-press', 'Legpress', 'legs', '{glutes}', 'machine', 5.0),
  (null, 'lunge', 'Výpady', 'legs', '{glutes}', 'dumbbell', 5.0),
  (null, 'bulgarian-split-squat', 'Bulharský dřep', 'legs', '{glutes}', 'dumbbell', 5.5),
  (null, 'leg-extension', 'Předkopávání', 'legs', '{}', 'machine', 4.0),
  (null, 'leg-curl', 'Zakopávání', 'legs', '{}', 'machine', 4.0),
  (null, 'romanian-deadlift', 'Rumunský mrtvý tah', 'legs', '{glutes,back}', 'barbell', 6.0),
  (null, 'deadlift', 'Mrtvý tah', 'back', '{legs,glutes,forearms}', 'barbell', 6.0),
  (null, 'hip-thrust', 'Hip thrust', 'glutes', '{legs}', 'barbell', 5.0),
  (null, 'glute-bridge', 'Hýžďový most', 'glutes', '{core}', 'bodyweight', 3.5),
  (null, 'calf-raise', 'Výpony lýtek', 'calves', '{}', 'bodyweight', 3.5),
  (null, 'seated-calf-raise', 'Výpony vsedě', 'calves', '{}', 'machine', 3.5),
  (null, 'push-up', 'Kliky', 'chest', '{triceps,shoulders,core}', 'bodyweight', 5.0),
  (null, 'bench-press', 'Bench press', 'chest', '{triceps,shoulders}', 'barbell', 5.5),
  (null, 'incline-bench-press', 'Bench press na šikmé lavici', 'chest', '{shoulders,triceps}', 'barbell', 5.5),
  (null, 'dumbbell-bench-press', 'Tlak s jednoručkami na lavici', 'chest', '{triceps,shoulders}', 'dumbbell', 5.0),
  (null, 'dumbbell-fly', 'Rozpažování s jednoručkami', 'chest', '{shoulders}', 'dumbbell', 4.0),
  (null, 'cable-crossover', 'Křížení kladek', 'chest', '{shoulders}', 'cable', 4.0),
  (null, 'dips', 'Kliky na bradlech', 'chest', '{triceps,shoulders}', 'bodyweight', 5.5),
  (null, 'pull-up', 'Přítahy', 'back', '{biceps,forearms}', 'pull_up_bar', 6.0),
  (null, 'chin-up', 'Shyby podhmatem', 'back', '{biceps}', 'pull_up_bar', 6.0),
  (null, 'lat-pulldown', 'Stahování horní kladky', 'back', '{biceps}', 'cable', 5.0),
  (null, 'barbell-row', 'Přítahy velké činky v předklonu', 'back', '{biceps,forearms}', 'barbell', 5.5),
  (null, 'dumbbell-row', 'Přítahy jednoručky v předklonu', 'back', '{biceps}', 'dumbbell', 5.0),
  (null, 'seated-cable-row', 'Přítahy spodní kladky vsedě', 'back', '{biceps}', 'cable', 5.0),
  (null, 'back-extension', 'Hyperextenze', 'back', '{glutes}', 'bench', 3.5),
  (null, 'overhead-press', 'Tlaky nad hlavu', 'shoulders', '{triceps,core}', 'barbell', 5.5),
  (null, 'dumbbell-shoulder-press', 'Tlaky s jednoručkami nad hlavu', 'shoulders', '{triceps}', 'dumbbell', 5.0),
  (null, 'lateral-raise', 'Upažování', 'shoulders', '{}', 'dumbbell', 4.0),
  (null, 'face-pull', 'Face pull', 'shoulders', '{back}', 'cable', 4.0),
  (null, 'reverse-fly', 'Zapažování v předklonu', 'shoulders', '{back}', 'dumbbell', 4.0),
  (null, 'barbell-curl', 'Bicepsový zdvih s velkou činkou', 'biceps', '{forearms}', 'barbell', 4.0),
  (null, 'dumbbell-curl', 'Bicepsový zdvih s jednoručkami', 'biceps', '{forearms}', 'dumbbell', 4.0),
  (null, 'hammer-curl', 'Kladivové zdvihy', 'biceps', '{forearms}', 'dumbbell', 4.0),
  (null, 'triceps-pushdown', 'Stahování kladky na triceps', 'triceps', '{}', 'cable', 4.0),
  (null, 'skull-crusher', 'Francouzský tlak', 'triceps', '{}', 'barbell', 4.0),
  (null, 'overhead-triceps-extension', 'Tricepsové tlaky nad hlavou', 'triceps', '{}', 'dumbbell', 4.0),
  (null, 'farmers-walk', 'Farmářská chůze', 'forearms', '{core,full_body}', 'dumbbell', 6.0),
  (null, 'plank', 'Prkno', 'core', '{shoulders}', 'bodyweight', 3.5),
  (null, 'crunch', 'Sedy-lehy', 'core', '{}', 'bodyweight', 3.5),
  (null, 'hanging-leg-raise', 'Zvedání nohou ve visu', 'core', '{forearms}', 'pull_up_bar', 4.0),
  (null, 'russian-twist', 'Ruský twist', 'core', '{}', 'bodyweight', 3.5),
  (null, 'kettlebell-swing', 'Švihy s kettlebellem', 'full_body', '{glutes,legs,back}', 'kettlebell', 8.0),
  (null, 'burpee', 'Angličáky', 'full_body', '{cardio}', 'bodyweight', 8.0),
  (null, 'clean-and-press', 'Přemístění a tlak', 'full_body', '{shoulders,legs}', 'barbell', 7.0),
  (null, 'rowing-machine', 'Veslařský trenažér', 'cardio', '{back,legs}', 'machine', 7.0),
  (null, 'jump-rope', 'Švihadlo', 'cardio', '{calves}', 'other', 10.0)
on conflict (slug) do update set
  name = excluded.name,
  muscle_group = excluded.muscle_group,
  secondary_muscle_groups = excluded.secondary_muscle_groups,
  equipment = excluded.equipment,
  met = excluded.met;

-- ---------------------------------------------------------------------------
-- Shop: checkout options from the design (Doručení na adresu 79 Kč · Platba při převzetí)
-- ---------------------------------------------------------------------------

insert into public.shop_shipping_methods (code, name, price_czk, free_from_czk, delivery_days_min, delivery_days_max, sort) values
  ('address', 'Doručení na adresu', 79, null, 3, 5, 0)
on conflict (code) do update set name = excluded.name, price_czk = excluded.price_czk,
  delivery_days_min = excluded.delivery_days_min, delivery_days_max = excluded.delivery_days_max;

insert into public.shop_payment_methods (code, name, fee_czk, sort) values
  ('cod', 'Platba při převzetí', 0, 0)
on conflict (code) do update set name = excluded.name, fee_czk = excluded.fee_czk;

-- Colours mirror src/components/shop/shop.ts (SHOP_COLORS).
insert into public.shop_colors (code, label, swatch) values
  ('cerna', 'Černá', '#252a32'),
  ('ocelove-modra', 'Ocelově modrá', '#516d88'),
  ('antracitova', 'Antracitová', '#3e4149'),
  ('olivova', 'Olivová', '#5d6a55'),
  ('tmave-modra', 'Tmavě modrá', '#3d526d'),
  ('grafitova', 'Grafitová', '#3e3743'),
  ('vinova', 'Vínová', '#764a5a'),
  ('svetle-seda', 'Světle šedá', '#aeb2ba'),
  ('piskova', 'Písková', '#a69478'),
  ('kremova', 'Krémová', '#dcd0c2')
on conflict (code) do update set label = excluded.label, swatch = excluded.swatch;

insert into public.shop_collections (slug, name, description, sort) values
  ('tricka', 'Trička', 'Volné střihy, pevná bavlna', 10),
  ('kratasy', 'Kraťasy', 'Lehké střihy na trénink', 20),
  ('kalhoty', 'Kalhoty', 'Tepláky a cargo střihy', 30),
  ('kontroverze', 'Kontroverze', 'Tričko Rebel, mikina a kšiltovka', 40)
on conflict (slug) do update set name = excluded.name, description = excluded.description, sort = excluded.sort;

insert into public.shop_products (slug, name, description, fit, price_czk, sort) values
  ('tricko-core', 'Tričko Core', 'Volný střih a pevnější bavlna. Tričko na silový trénink i běžné nošení.', 'Oversize', 649, 10),
  ('mikina-pump', 'Mikina Pump', 'Bavlněná mikina s kapucí a klokaní kapsou. Pohodlná vrstva na rozcvičení i cestu z fitka.', 'Regular', 1190, 20),
  ('sortky-training', 'Šortky Training', 'Lehké tréninkové šortky s pružným pasem a šňůrkou. Střih nad kolena nechá prostor pro pohyb.', 'Regular', 799, 30),
  ('ksiltovka-club', 'Kšiltovka Club', 'Šestipanelová kšiltovka se zahnutým kšiltem a nastavitelným zapínáním.', null, 449, 40),
  ('tricko-rebel', 'Tričko Rebel', 'Volný střih z pevné bavlny s výraznou grafikou kolekce Kontroverze.', 'Oversize', 749, 50),
  ('sortky-sprint', 'Šortky Sprint', 'Lehké šortky s delším střihem, pružným pasem a boční kapsou na zip.', 'Regular', 849, 60),
  ('teplaky-core', 'Tepláky Core', 'Tepláky s pružným pasem a zúženými nohavicemi s náplětem u kotníků.', 'Regular', 1090, 70),
  ('kalhoty-cargo', 'Kalhoty Cargo', 'Kalhoty s rovným střihem a prostornými bočními kapsami. Pevná tkanina na každý den.', 'Rovný', 1290, 80)
on conflict (slug) do update set name = excluded.name, description = excluded.description, fit = excluded.fit,
  price_czk = excluded.price_czk, sort = excluded.sort;

insert into public.shop_product_collections (collection_slug, product_id, sort)
select c.collection_slug, p.id, c.sort
from (values
  ('tricka', 'tricko-core', 10), ('tricka', 'tricko-rebel', 20),
  ('kratasy', 'sortky-training', 10), ('kratasy', 'sortky-sprint', 20),
  ('kalhoty', 'teplaky-core', 10), ('kalhoty', 'kalhoty-cargo', 20),
  ('kontroverze', 'tricko-rebel', 10), ('kontroverze', 'mikina-pump', 20), ('kontroverze', 'ksiltovka-club', 30)
) as c (collection_slug, product_slug, sort)
join public.shop_products p on p.slug = c.product_slug
on conflict do nothing;

-- image_path is the illustration in src/assets/shop/ (first colour = default, as in SHOP_PRODUCTS).
insert into public.shop_product_colors (product_id, color_code, image_path, figma_node_id, is_default, sort)
select p.id, c.color_code, c.image_path, c.node_id, c.is_default, c.sort
from (values
  ('tricko-core', 'cerna', 'shop/tricko-core.svg', '302:11', true, 0),
  ('tricko-core', 'ocelove-modra', 'shop/tricko-core-ocelove-modra.svg', '332:14', false, 1),
  ('mikina-pump', 'ocelove-modra', 'shop/mikina-pump.svg', '302:18', true, 0),
  ('mikina-pump', 'antracitova', 'shop/mikina-pump-antracitova.svg', '332:20', false, 1),
  ('sortky-training', 'cerna', 'shop/sortky-training.svg', '302:25', true, 0),
  ('sortky-training', 'olivova', 'shop/sortky-training-olivova.svg', '332:26', false, 1),
  ('ksiltovka-club', 'svetle-seda', 'shop/ksiltovka-club.svg', '302:33', true, 0),
  ('ksiltovka-club', 'tmave-modra', 'shop/ksiltovka-club-tmave-modra.svg', '332:32', false, 1),
  ('tricko-rebel', 'kremova', 'shop/tricko-rebel.svg', '309:48', true, 0),
  ('tricko-rebel', 'grafitova', 'shop/tricko-rebel-grafitova.svg', '332:39', false, 1),
  ('sortky-sprint', 'ocelove-modra', 'shop/sortky-sprint.svg', '309:93', true, 0),
  ('sortky-sprint', 'vinova', 'shop/sortky-sprint-vinova.svg', '332:46', false, 1),
  ('teplaky-core', 'antracitova', 'shop/teplaky-core.svg', '309:138', true, 0),
  ('teplaky-core', 'svetle-seda', 'shop/teplaky-core-svetle-seda.svg', '332:51', false, 1),
  ('kalhoty-cargo', 'olivova', 'shop/kalhoty-cargo.svg', '309:184', true, 0),
  ('kalhoty-cargo', 'piskova', 'shop/kalhoty-cargo-piskova.svg', '332:56', false, 1)
) as c (product_slug, color_code, image_path, node_id, is_default, sort)
join public.shop_products p on p.slug = c.product_slug
on conflict (product_id, color_code) do update set image_path = excluded.image_path,
  figma_node_id = excluded.figma_node_id, is_default = excluded.is_default, sort = excluded.sort;

-- Sizes S–XL (ShopSizePicker); the cap is one adjustable size.
insert into public.shop_product_variants (product_id, color_code, size, sku)
select pc.product_id, pc.color_code, s.size, upper(p.slug || '-' || pc.color_code || '-' || s.size)
from public.shop_product_colors pc
join public.shop_products p on p.id = pc.product_id
cross join lateral unnest(
  case when p.slug = 'ksiltovka-club' then array['UNI'] else array['S', 'M', 'L', 'XL'] end
) as s (size)
on conflict (product_id, color_code, size) do nothing;
