-- Open Food Facts exports use two layouts for the selected front photo.
-- Keep the product code as text, including any leading zeroes.
create or replace function food_import.off_image_url(p_data jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  with images as (
    select p_data -> 'images' as all_images, p_data #> '{images,selected,front}' as selected_front
  ), front as (
    select 'front_' || key as photo, value ->> 'rev' as rev, 0 as priority
    from images, jsonb_each(case when jsonb_typeof(selected_front) = 'object' then selected_front else '{}'::jsonb end)
    union all
    select key, value ->> 'rev', 1
    from images, jsonb_each(case when jsonb_typeof(all_images) = 'object' then all_images else '{}'::jsonb end)
  ), product as (
    select p_data ->> 'code' as code
  )
  select 'https://images.openfoodfacts.org/images/products/'
    || case when length(code) <= 8 then code
       else regexp_replace(lpad(code, greatest(13, length(code)), '0'), '^(\d{3})(\d{3})(\d{3})(\d+)$', '\1/\2/\3/\4') end
    || '/' || photo || '.' || rev || '.400.jpg'
  from front, product
  where code ~ '^[0-9]{6,14}$' and photo ~ '^front_[a-z]{2,3}([_-][a-z]{2})?$' and rev ~ '^[0-9]+$'
  order by priority, (photo = 'front_cs') desc, (photo = 'front_sk') desc,
    (photo = 'front_' || (p_data ->> 'lang')) desc nulls last, photo
  limit 1
$$;

-- The dump used gross gram weights for these two single cans. Keep their portion IDs.
update public.food_portions p
set quantity = cans.volume_ml, label = '1 plechovka (' || cans.volume_ml || ' ml)'
from public.foods f
join (values ('5060896624235', 510, 500), ('5999571051496', 262, 250))
  as cans(code, gross_weight, volume_ml) on cans.code = f.source_ref
where f.source = 'off' and f.base_unit = 'g' and p.food_id = f.id
  and p.kind = 'package' and p.quantity = cans.gross_weight
  and not exists (
    select from public.food_portions other
    where other.food_id = f.id and other.kind = 'package' and other.quantity = cans.volume_ml
  );

-- Verified cans and bottles. Each barcode identifies one specific package.
-- Open Food Facts data (ODbL), product images (CC BY-SA 3.0).
-- Czech Red Bull barcodes: https://www.peal.cz/admin/files/ModuleText/55/katalog-peal-2026-6979c54d26093.pdf
-- Classic Red Bull nutrition: https://www.redbull.com/cz-cs/energydrink/products/red-bull-energy-drink-ingredients-list
-- The Czech 355 ml and 473 ml cans use front photos of the same format from another market.
-- Red Bull Sugarfree: https://eshop.rojal.cz/red-bull-sugar-free-0-25-l
-- Big Shock Original: https://eshop.rojal.cz/big-shock-energy-0-5-l
-- Big Shock Exotic: https://jednotahlinsko.e-coop.cz/sec/v281138.html
-- HELL Classic 500 ml: https://www.hellenergy.sk/hell-classic-premium
-- Semtex codes: https://smlouvy.gov.cz/smlouva/soubor/38760180/P%C5%99%C3%ADloha%20Z%C3%A1kladn%C3%AD_cen%C3%ADk_%C4%8CR_Kofola_01.2025_k%20uve%C5%99ejn%C4%9Bn%C3%AD.pdf
with drinks(code, name, brand, unit_ml, units, container, photo_path, nutrients) as (
  values
    ('9002490200077', 'Red Bull Energy Drink Original', 'Red Bull', 250, 1, '1 plechovka', '900/249/020/0077/front_de.3.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":46,"energy-kj":195,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40.0,"sugars":11,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('90162855', 'Red Bull Energy Drink Original', 'Red Bull', 355, 1, '1 plechovka', '900/249/020/6840/front_de.17.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":46,"energy-kj":195,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40.0,"sugars":11,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('9002490213855', 'Red Bull Energy Drink Original', 'Red Bull', 473, 1, '1 plechovka', '900/249/021/0991/front_en.6.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":46,"energy-kj":195,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40.0,"sugars":11,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('9002490208318', 'Red Bull Energy Drink Original', 'Red Bull', 250, 2, '1 plechovka', '900/249/020/8318/front_fr.10.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":46,"energy-kj":195,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40.0,"sugars":11,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('9002490100490', 'Red Bull Energy Drink Original', 'Red Bull', 250, 4, '1 plechovka', '900/249/010/0490/front_en.67.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":46,"energy-kj":195,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40.0,"sugars":11,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('9002490255626', 'Red Bull Energy Drink Original', 'Red Bull', 250, 1, '1 plechovka', '900/249/025/5626/front_fr.3.400.jpg', '{"carbohydrates":11.0,"energy-kcal":44.0,"energy-kj":195.0,"fat":0.0,"pantothenic-acid":2.0,"proteins":0.0,"salt":0.1,"saturated-fat":0.0,"sodium":40.0,"sugars":11.0,"vitamin-b12":2.0,"vitamin-b6":2.0,"vitamin-pp":8.0}'),
    ('9002490206840', 'Red Bull Energy Drink Original', 'Red Bull', 355, 1, '1 plechovka', '900/249/020/6840/front_de.17.400.jpg', '{"caffeine":32.0,"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":195.0,"fat":0.0,"pantothenic-acid":2.0,"proteins":0.0,"salt":0.1,"saturated-fat":0.0,"sodium":40.0,"sugars":11.0,"vitamin-b12":2.0,"vitamin-b6":2.0,"vitamin-pp":8.0}'),
    ('9002490210991', 'Red Bull Energy Drink Original', 'Red Bull', 473, 1, '1 plechovka', '900/249/021/0991/front_en.6.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":187.0,"fat":0.0,"pantothenic-acid":2.0,"proteins":0.0,"saturated-fat":0.0,"sugars":11.0,"taurine":400.0,"vitamin-pp":8.0}'),
    ('90435577', 'Red Bull Zero', 'Red Bull', 250, 1, '1 plechovka', '000/009/043/5577/front_cs.5.400.jpg', '{"caffeine":32,"carbohydrates":2,"energy-kcal":2,"energy-kj":10,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.02,"saturated-fat":0,"sodium":8,"sugars":0,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('9002490200220', 'Red Bull Sugarfree', 'Red Bull', 250, 1, '1 plechovka', '900/249/020/0220/front_en.109.400.jpg', '{"caffeine":32,"carbohydrates":0,"energy-kcal":3,"energy-kj":13,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40,"sugars":0,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('90162800', 'Red Bull Sugarfree', 'Red Bull', 250, 1, '1 plechovka', '000/009/016/2800/front_en.269.400.jpg', '{"caffeine":32,"carbohydrates":0,"energy-kcal":3,"energy-kj":13,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40,"sugars":0,"vitamin-b12":2,"vitamin-b6":2,"vitamin-pp":8}'),
    ('9002490281465', 'Red Bull Pink Edition Lesní ovoce bez cukru', 'Red Bull', 250, 1, '1 plechovka', '900/249/028/1465/front_en.12.400.jpg', '{"caffeine":32.0,"carbohydrates":0.0,"energy-kcal":2.0,"energy-kj":11.0,"fat":0.0,"pantothenic-acid":2.0,"proteins":0.0,"salt":0.1,"sodium":40.0}'),
    ('90376795', 'Red Bull Blue Edition Borůvka', 'Red Bull', 250, 1, '1 plechovka', '000/009/037/6795/front_en.3.400.jpg', '{"caffeine":32.0,"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":187.0,"fat":0.0,"proteins":0.0,"salt":0.0975,"sodium":39.0,"sugars":11.0}'),
    ('90415784', 'Red Bull Yellow Edition Tropické ovoce', 'Red Bull', 250, 1, '1 plechovka', '000/009/041/5784/front_cs.19.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":46,"energy-kj":198,"fat":0,"proteins":0,"salt":0.1,"saturated-fat":0,"sodium":40.0,"sugars":11}'),
    ('9002490281502', 'Red Bull Green Edition Curuba a bezový květ', 'Red Bull', 250, 1, '1 plechovka', '900/249/028/1502/front_en.6.400.jpg', '{"carbohydrates":11.0,"energy-kcal":45.0,"energy-kj":187.0,"fat":0.0,"fiber":0.0,"proteins":0.0,"salt":0.0,"saturated-fat":0.0,"sodium":0.0,"sugars":11.0}'),
    ('9002490272920', 'Red Bull Sea Blue Edition Juneberry', 'Red Bull', 250, 1, '1 plechovka', '900/249/027/2920/front_en.3.400.jpg', '{"caffeine":32.0,"carbohydrates":11.0,"energy-kcal":45.0,"energy-kj":187.0,"fat":0.0,"fiber":0.0,"proteins":0.0,"salt":0.0003,"saturated-fat":0.0,"sodium":0.12,"sugars":11.0,"vitamin-b12":2.0,"vitamin-b6":2.0}'),
    ('9002490286743', 'Red Bull Winter Edition Jablko Fuji a zázvor', 'Red Bull', 250, 1, '1 plechovka', '900/249/028/6743/front_en.5.400.jpg', '{"carbohydrates":11.0,"energy-kcal":45.0,"energy-kj":187.0,"fat":0.0,"pantothenic-acid":2.0,"proteins":0.0,"salt":0.0975,"sodium":39.0,"sugars":11.0}'),
    ('8594033170028', 'Big Shock! Original', 'Big Shock!', 500, 1, '1 plechovka', '859/403/317/0028/front_en.3.400.jpg', '{"caffeine":32,"carbohydrates":13,"energy-kcal":53,"energy-kj":227,"fat":0,"pantothenic-acid":1.8,"proteins":0,"salt":0,"saturated-fat":0,"sodium":0,"sugars":13,"vitamin-b2":0.42,"vitamin-b6":0.42,"vitamin-b9":60,"vitamin-pp":4.8}'),
    ('8594033172473', 'Big Shock! Exotic', 'Big Shock!', 500, 1, '1 plechovka', '859/403/317/2473/front_cs.5.400.jpg', '{"caffeine":32,"carbohydrates":12,"energy-kcal":50,"energy-kj":214,"fat":0,"pantothenic-acid":1.2,"proteins":0,"salt":0.005,"saturated-fat":0,"sodium":2.0,"sugars":12,"vitamin-b12":0.5,"vitamin-b6":0.28,"vitamin-pp":3.2}'),
    ('8594033170974', 'Big Shock! Gold', 'Big Shock!', 500, 1, '1 plechovka', '859/403/317/0974/front_en.6.400.jpg', '{"carbohydrates":12.5,"energy-kcal":51,"energy-kj":212.5,"fat":0,"proteins":0,"salt":0,"saturated-fat":0,"sodium":0,"sugars":12.5}'),
    ('8594033175207', 'Big Shock! Watermelon', 'Big Shock!', 500, 1, '1 plechovka', '859/403/317/5207/front_cs.5.400.jpg', '{"carbohydrates":12.2,"energy-kcal":53,"energy-kj":207.4,"fat":0,"proteins":0,"salt":0.0025,"sodium":1.0}'),
    ('8586011332757', 'Semtex Original', 'Semtex', 500, 1, '1 plechovka', '858/601/133/2757/front_cs.19.400.jpg', '{"carbohydrates":12.0,"energy-kcal":50.0,"energy-kj":211.0,"fat":0.5,"fiber":0.0,"pantothenic-acid":1.8,"proteins":0.5,"salt":0.01,"saturated-fat":0.1,"sodium":4.0,"sugars":12.0,"vitamin-pp":4.8}'),
    ('8586011332719', 'Semtex Energy High', 'Semtex', 500, 1, '1 plechovka', '858/601/133/2719/front_cs.23.400.jpg', '{"carbohydrates":11.0,"energy-kcal":47.0,"energy-kj":200.0,"fat":0.5,"pantothenic-acid":2.1,"proteins":0.5,"salt":0.01,"saturated-fat":0.1,"sodium":4.0,"sugars":11.0,"vitamin-pp":8.0}'),
    ('8595231217676', 'Semtex Air', 'Semtex', 500, 1, '1 plechovka', '859/523/121/7676/front_en.4.400.jpg', '{"carbohydrates":11.0,"energy-kcal":47.0,"energy-kj":214.0,"fat":0.5,"proteins":0.5,"salt":0.25,"saturated-fat":0.1,"sodium":100.0,"sugars":11.0}'),
    ('8595231216679', 'Semtex Extrem', 'Semtex', 500, 1, '1 plechovka', '859/523/121/6679/front_en.3.400.jpg', '{"carbohydrates":11.0,"energy-kcal":44.0,"energy-kj":214.0,"fat":0.5,"proteins":0.5,"saturated-fat":0.1,"sugars":11.0}'),
    ('8594003847790', 'Semtex Cactus', 'Semtex', 500, 1, '1 plechovka', '859/400/384/7790/front_en.9.400.jpg', '{"carbohydrates":12.0,"energy-kcal":50.0,"energy-kj":209.0,"fat":0.5,"proteins":0.5,"salt":0.01,"saturated-fat":0.1,"sodium":4.0,"sugars":12.0}'),
    ('8586011332672', 'Semtex Cactus', 'Semtex', 500, 1, '1 plechovka', '858/601/133/2672/front_en.3.400.jpg', '{"energy-kcal":50.0,"energy-kj":211.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":2.1,"proteins":0.0,"salt":0.0,"saturated-fat":0.0,"sodium":0.0,"sugars":12.0,"vitamin-pp":8.0}'),
    ('5999571050420', 'HELL Energy Classic', 'HELL Energy', 500, 1, '1 plechovka', '599/957/105/0420/front_en.13.400.jpg', '{"caffeine":30,"carbohydrates":10.9,"energy-kcal":46,"energy-kj":194,"fat":0,"pantothenic-acid":2,"proteins":0,"salt":0.2,"saturated-fat":0,"sodium":80.0,"sugars":10.9,"vitamin-b12":0.2,"vitamin-b2":0.6,"vitamin-b6":0.8,"vitamin-pp":8}'),
    ('5999571051748', 'HELL Energy Black Cherry', 'HELL Energy', 500, 1, '1 plechovka', '599/957/105/1748/front_en.17.400.jpg', '{"carbohydrates":10.9,"energy-kcal":46.0,"energy-kj":194.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":2.0,"proteins":0.0,"salt":0.2,"saturated-fat":0.0,"sodium":80.0,"sugars":10.9,"vitamin-b12":0.2,"vitamin-b2":0.6,"vitamin-b6":0.8,"vitamin-pp":8.0}'),
    ('5999571051496', 'HELL Energy Black Cherry', 'HELL Energy', 250, 1, '1 plechovka', '599/957/105/1496/front_en.3.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":187.0,"fat":0.0,"proteins":0.0,"salt":0.2,"saturated-fat":0.0,"sodium":80.0,"sugars":11.0}'),
    ('5060337506533', 'Monster Energy Original', 'Monster Energy', 355, 1, '1 plechovka', '506/033/750/6533/front_fr.19.400.jpg', '{"carbohydrates":12.0,"energy-kcal":47.0,"energy-kj":212.5,"fat":0.0,"proteins":0.5,"salt":0.19,"saturated-fat":0.0,"sodium":76.0,"sugars":11.0}'),
    ('5060335634276', 'Monster Energy Original', 'Monster Energy', 500, 1, '1 plechovka', '506/033/563/4276/front_en.23.400.jpg', '{"carbohydrates":12.0,"energy-kcal":47.0,"energy-kj":201.0,"salt":0.19,"sodium":76.0,"sugars":11.0,"vitamin-pp":8.5}'),
    ('5060896624235', 'Monster Energy Original', 'Monster Energy', 500, 1, '1 plechovka', '506/089/662/4235/front_en.25.400.jpg', '{"carbohydrates":12.0,"energy-kcal":47.0,"energy-kj":201.0,"fat":0.0,"salt":0.19,"sodium":76.0,"sugars":11.0}'),
    ('5060166692599', 'Monster Energy Original', 'Monster Energy', 500, 1, '1 plechovka', '506/016/669/2599/front_fr.3.400.jpg', '{"carbohydrates":12.0,"energy-kcal":47.0,"energy-kj":204.0,"fat":0.0,"proteins":0.0,"salt":0.1875,"sodium":75.0,"sugars":11.0}'),
    ('5060896626406', 'Monster Energy Ultra White', 'Monster Energy', 500, 1, '1 plechovka', '506/089/662/6406/front_en.5.400.jpg', '{"caffeine":30.0,"carbohydrates":0.9,"energy-kcal":2.0,"energy-kj":10.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":4.2,"proteins":0.0,"salt":0.2,"saturated-fat":0.0,"sodium":80.0,"sugars":0.0,"vitamin-pp":8.5}'),
    ('5060896626420', 'Monster Energy Ultra Paradise', 'Monster Energy', 500, 1, '1 plechovka', '506/089/662/6420/front_cs.3.400.jpg', '{"carbohydrates":0.9,"energy-kcal":3.0,"energy-kj":12.0,"fat":0.0,"pantothenic-acid":4.2,"proteins":0.0,"salt":0.16,"saturated-fat":0.0,"sodium":64.0,"sugars":0.0,"vitamin-pp":8.5}'),
    ('5056784900482', 'Monster Energy Ultra Strawberry Dreams', 'Monster Energy', 500, 1, '1 plechovka', '505/678/490/0482/front_en.9.400.jpg', '{"caffeine":30.0,"carbohydrates":0.8,"energy-kcal":2.0,"energy-kj":10.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":4.2,"proteins":0.0,"salt":0.16,"saturated-fat":0.0,"sodium":64.0,"sugars":0.0,"vitamin-pp":8.5}'),
    ('5061013946919', 'Monster Energy Ultra Pink', 'Monster Energy', 500, 1, '1 plechovka', '506/101/394/6919/front_en.3.400.jpg', '{"caffeine":32.0,"carbohydrates":0.6,"energy-kcal":3.2,"energy-kj":13.4,"fat":0.0,"fiber":0.0,"proteins":0.0,"salt":0.2,"saturated-fat":0.0,"sodium":80.0,"sugars":0.0}'),
    ('5060896626390', 'Monster Energy Mango Loco', 'Monster Energy', 500, 1, '1 plechovka', '506/089/662/6390/front_en.14.400.jpg', '{"caffeine":32.0,"carbohydrates":12.0,"energy-kcal":47.8,"energy-kj":204.0,"fat":0.0,"fiber":0.0,"proteins":0.0,"salt":0.047,"saturated-fat":0.0,"sodium":18.8,"sugars":11.2}'),
    ('5060896626383', 'Monster Energy Pipeline Punch', 'Monster Energy', 500, 1, '1 plechovka', '506/089/662/6383/front_en.14.400.jpg', '{"caffeine":32.0,"carbohydrates":9.0,"energy-kcal":36.0,"energy-kj":150.0,"fat":0.0,"proteins":0.0,"sugars":8.5}'),
    ('5061013943949', 'Monster Energy Aussie Style Lemonade', 'Monster Energy', 500, 1, '1 plechovka', '506/101/394/3949/front_af.4.400.jpg', '{"caffeine":32,"carbohydrates":11,"energy-kcal":42,"energy-kj":187,"fat":0,"proteins":0,"salt":0.0785,"sodium":31.4,"sugars":9.7,"vitamin-b12":2.6,"vitamin-b2":0.7,"vitamin-b6":0.8}'),
    ('5056784912621', 'Monster Energy Viking Berry', 'Monster Energy', 500, 1, '1 plechovka', '505/678/491/2621/front_en.5.400.jpg', '{"caffeine":32.0,"carbohydrates":11.0,"energy-kcal":42.0,"energy-kj":187.0,"fat":0.0,"proteins":0.0,"salt":0.0975,"sodium":39.0,"sugars":9.8}'),
    ('5056784907443', 'Monster Energy Lando Norris Zero Sugar', 'Monster Energy', 500, 1, '1 plechovka', '505/678/490/7443/front_cs.9.400.jpg', '{"carbohydrates":0.3,"energy-kcal":2.0,"energy-kj":5.1,"fat":0.0,"proteins":0.0,"salt":0.35,"sodium":140.0,"vitamin-b12":2.5,"vitamin-b2":0.7,"vitamin-b6":0.8}'),
    ('5060947549852', 'Monster Energy Zero Sugar', 'Monster Energy', 500, 1, '1 plechovka', '506/094/754/9852/front_cs.7.400.jpg', '{"caffeine":32.0,"carbohydrates":1.0,"energy-kcal":3.0,"energy-kj":15.0,"fat":0.0,"proteins":0.0,"salt":0.19,"saturated-fat":0.0,"sodium":76.0,"sugars":0.0,"vitamin-pp":8.5}'),
    ('8594057636944', 'Tiger Energy Drink Original', 'Tiger', 250, 1, '1 plechovka', '859/405/763/6944/front_cs.4.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":197.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":2.0,"proteins":0.0,"salt":0.17,"saturated-fat":0.0,"sodium":68.0,"sugars":11.0,"taurine":400.0}'),
    ('8595646202724', 'Tiger Energy Drink Original', 'Tiger', 250, 1, '1 plechovka', '859/564/620/2724/front_cs.3.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":197.0,"fat":0.0,"proteins":0.0,"salt":0.17,"saturated-fat":0.0,"sodium":68.0,"sugars":11.0}'),
    ('8594057637859', 'Tiger Energy Drink Original', 'Tiger', 500, 1, '1 plechovka', '859/405/763/7859/front_en.36.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":187.0,"fat":0.0,"pantothenic-acid":1.98,"proteins":0.0,"salt":0.0004,"sodium":0.16,"sugars":11.0,"vitamin-b12":0.5,"vitamin-b6":0.7}'),
    ('8586010871332', 'Tiger Energy Drink Original', 'Tiger', 500, 1, '1 plechovka', '858/601/087/1332/front_sk.11.400.jpg', '{"carbohydrates":11.0,"energy-kcal":44.0,"energy-kj":197.0,"fat":0.0,"proteins":0.0,"salt":0.17,"saturated-fat":0.0,"sodium":68.0,"sugars":11.0}'),
    ('8595646200188', 'Tiger Speed', 'Tiger', 500, 1, '1 plechovka', '859/564/620/0188/front_en.29.400.jpg', '{"caffeine":32.0,"carbohydrates":8.7,"energy-kcal":36.0,"energy-kj":147.9,"fat":0.0,"proteins":0.0,"salt":0.1175,"saturated-fat":0.0,"sodium":47.0,"sugars":8.7}'),
    ('8595646203332', 'Tiger Cactus Attack', 'Tiger', 500, 1, '1 plechovka', '859/564/620/3332/front_en.4.400.jpg', '{"carbohydrates":8.9,"energy-kcal":37.0,"energy-kj":158.0,"fat":0.0,"proteins":0.0,"salt":0.014,"saturated-fat":0.0,"sodium":5.6,"sugars":8.9}'),
    ('8595646203356', 'Tiger Zero', 'Tiger', 500, 1, '1 plechovka', '859/564/620/3356/front_cs.8.400.jpg', '{"carbohydrates":0.0,"energy-kcal":1.0,"energy-kj":5.0,"fat":0.0,"proteins":0.0,"salt":0.1675,"saturated-fat":0.0,"sodium":67.0,"sugars":0.0}'),
    ('8586010871820', 'Tiger Mango', 'Tiger', 250, 1, '1 plechovka', '858/601/087/1820/front_en.9.400.jpg', '{"carbohydrates":9.3,"energy-kcal":39.0,"energy-kj":163.0,"fat":0.0,"sugars":9.3}'),
    ('8595646207965', 'Tiger Placebo Original', 'Tiger', 500, 1, '1 plechovka', '859/564/620/7965/front_es.5.400.jpg', '{"carbohydrates":4.9,"energy-kcal":21.0,"energy-kj":87.0,"fat":0.0,"proteins":0.0,"sugars":4.9}'),
    ('5900497041096', 'Rockstar Refresh Strawberry Lime Zero', 'Rockstar', 500, 1, '1 plechovka', '590/049/704/1096/front_fr.3.400.jpg', '{"carbohydrates":0.7,"energy-kcal":4.0,"energy-kj":17.0,"fat":0.0,"fiber":0.0,"proteins":0.0,"salt":0.06,"saturated-fat":0.0,"sodium":24.0,"sugars":0.0,"vitamin-pp":3.2}'),
    ('5900552029564', 'N''Gine Energy Drink', 'N''Gine', 250, 1, '1 plechovka', '590/055/202/9564/front_pl.19.400.jpg', '{"caffeine":32.0,"carbohydrates":9.9,"energy-kcal":42.0,"energy-kj":180.0,"fat":0.0,"pantothenic-acid":1.98,"proteins":0.0,"salt":0.18,"saturated-fat":0.0,"sodium":72.0,"sugars":9.9,"taurine":350.0,"vitamin-pp":7.0}'),
    ('4063367354007', 'Crazy Wolf Energy Drink', 'Crazy Wolf', 250, 1, '1 plechovka', '406/336/735/4007/front_en.17.400.jpg', '{"caffeine":30.0,"carbohydrates":11.0,"energy-kcal":47.0,"energy-kj":201.0,"fat":0.5,"fiber":0.5,"pantothenic-acid":2.4,"proteins":0.5,"salt":0.18,"saturated-fat":0.1,"sodium":72.0,"sugars":11.0,"taurine":380.0,"vitamin-pp":6.4}'),
    ('4335896499420', 'Crazy Wolf Energy Drink', 'Crazy Wolf', 250, 1, '1 plechovka', '433/589/649/9420/front_cs.20.400.jpg', '{"carbohydrates":11.0,"energy-kcal":50.5,"energy-kj":196.0,"fat":0.5,"proteins":0.5,"salt":0.17,"saturated-fat":0.1,"sodium":68.0,"sugars":11.0}'),
    ('4063367354069', 'Crazy Wolf Energy Drink', 'Crazy Wolf', 250, 1, '1 plechovka', '406/336/735/4069/front_sk.15.400.jpg', '{"carbohydrates":11.0,"energy-kcal":47.0,"energy-kj":201.0,"fat":0.5,"fiber":0.5,"pantothenic-acid":2.4,"proteins":0.5,"salt":0.18,"saturated-fat":0.1,"sodium":72.0,"sugars":11.0,"vitamin-pp":6.4}'),
    ('4067776041770', 'Crazy Wolf Energy Drink Jablko', 'Crazy Wolf', 250, 1, '1 plechovka', '406/777/604/1770/front_cs.3.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":195.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":0.9,"proteins":0.0,"salt":0.06,"saturated-fat":0.0,"sodium":24.0,"sugars":11.0}'),
    ('4335896499505', 'Crazy Wolf Energy Drink Cola', 'Crazy Wolf', 250, 1, '1 plechovka', '433/589/649/9505/front_cs.6.400.jpg', '{"caffeine":30.0,"carbohydrates":11.0,"energy-kcal":44.0,"energy-kj":187.0,"fat":0.5,"fiber":0.5,"proteins":0.5,"salt":0.01,"saturated-fat":0.1,"sodium":4.0,"sugars":11.0}'),
    ('4335896501741', 'Crazy Wolf Energy Drink Sugar Free', 'Crazy Wolf', 1000, 1, '1 láhev', '433/589/650/1741/front_pl.4.400.jpg', '{"caffeine":30.0,"carbohydrates":0.5,"energy-kcal":3.0,"energy-kj":12.0,"fat":0.5,"fiber":0.5,"pantothenic-acid":2.4,"proteins":0.5,"salt":0.16,"saturated-fat":0.1,"sodium":64.0,"sugars":0.5,"taurine":380.0,"vitamin-pp":6.4}'),
    ('4056489159056', 'Kong Strong Tropical', 'Kong Strong', 250, 1, '1 plechovka', '405/648/915/9056/front_en.3.400.jpg', '{"carbohydrates":10.6,"energy-kcal":45.0,"energy-kj":211.2,"fat":0.5,"fiber":0.5,"proteins":0.5,"salt":0.1975,"sodium":79.0,"sugars":10.6}'),
    ('20418649', 'Kong Strong Wild Power Mojito', 'Kong Strong', 250, 1, '1 plechovka', '000/002/041/8649/front_fr.3.400.jpg', '{"carbohydrates":11.3,"energy-kcal":47.0,"energy-kj":203.0,"fat":0.0,"pantothenic-acid":1.98,"proteins":0.0,"salt":0.2,"saturated-fat":0.0,"sodium":80.0,"sugars":11.3,"vitamin-pp":7.0}'),
    ('4337256672818', 'Fire-Bird Energy Drink Cranberry', 'Fire-Bird', 250, 1, '1 plechovka', '433/725/667/2818/front_cs.9.400.jpg', '{"carbohydrates":11.0,"energy-kcal":46.0,"energy-kj":192.0,"fat":0.3,"pantothenic-acid":2.0,"proteins":0.2,"salt":0.0005,"saturated-fat":0.05,"sodium":0.2,"sugars":11.0}'),
    ('9008684051456', 'Clever Energy Drink Sugar Free', 'Clever', 250, 1, '1 plechovka', '900/868/405/1456/front_en.3.400.jpg', '{"caffeine":32.0,"carbohydrates":0.0,"energy-kcal":3.0,"energy-kj":74.0,"fat":0.0,"fiber":0.0,"pantothenic-acid":0.9,"proteins":0.0,"salt":0.17,"saturated-fat":0.0,"sodium":68.0,"sugars":0.0,"vitamin-b12":0.38,"vitamin-b6":0.21,"vitamin-pp":2.4}'),
    ('8594188360091', 'Erebos Original', 'Erebos', 250, 1, '1 láhev', '859/418/836/0091/front_cs.14.400.jpg', '{"carbohydrates":8.0,"energy-kcal":32.0,"energy-kj":136.0,"fat":0.04,"proteins":0.0,"salt":0.04,"saturated-fat":0.04,"sodium":16.0,"sugars":6.9}'),
    ('8594188360107', 'Erebos Dry', 'Erebos', 250, 1, '1 láhev', '859/418/836/0107/front_cs.3.400.jpg', '{"carbohydrates":0.0,"energy-kcal":0.0,"energy-kj":0.0,"fat":0.04,"proteins":0.0,"salt":0.04,"saturated-fat":0.04,"sodium":16.0,"sugars":0.0}'),
    ('8595723300909', 'Guarana No Sleep Brainer Mango', 'Guarana', 500, 1, '1 plechovka', '859/572/330/0909/front_en.5.400.jpg', '{"caffeine":40.0,"carbohydrates":10.1,"energy-kcal":44.0,"energy-kj":171.7,"fat":0.0,"pantothenic-acid":0.9,"proteins":0.0,"salt":0.1475,"saturated-fat":0.0,"sodium":59.0,"sugars":10.1,"vitamin-b6":0.21}')
), published as (
  insert into public.foods as food (
    source, source_ref, owner_id, barcode, name, brand, kind, base_unit, quantity_text, image_url, categories, nutrients
  )
  select 'off', drinks.code, null, drinks.code, drinks.name, drinks.brand, 'drink', 'ml',
    case when drinks.units = 1 then drinks.unit_ml || ' ml' else drinks.units || ' × ' || drinks.unit_ml || ' ml' end,
    'https://images.openfoodfacts.org/images/products/' || drinks.photo_path,
    array['en:beverages', 'en:energy-drinks'], drinks.nutrients::jsonb
  from drinks
  on conflict (source, source_ref) do update set
    barcode = excluded.barcode,
    name = excluded.name,
    brand = excluded.brand,
    kind = excluded.kind,
    base_unit = excluded.base_unit,
    quantity_text = excluded.quantity_text,
    image_url = coalesce(nullif(food.image_url, ''), excluded.image_url),
    categories = case when 'en:energy-drinks' = any (food.categories) then food.categories
                      else array_append(food.categories, 'en:energy-drinks') end,
    nutrients = case when food.base_unit = 'ml' then food.nutrients || excluded.nutrients else excluded.nutrients end,
    retired_at = null
  returning id, source_ref
), portions as (
  select p.id as food_id, 'package'::public.portion_kind as kind, d.unit_ml * d.units as quantity,
    case when d.units = 1 then d.container || ' (' || d.unit_ml || ' ml)'
         else '1 balení (' || d.units || ' × ' || d.unit_ml || ' ml)' end as label,
    not exists (select from public.food_portions fp where fp.food_id = p.id and fp.is_default) as is_default,
    2 as sort
  from published p join drinks d on d.code = p.source_ref
  union all
  select p.id, 'piece', d.unit_ml, d.container || ' (' || d.unit_ml || ' ml)', false, 1
  from published p join drinks d on d.code = p.source_ref
  where d.units > 1
)
insert into public.food_portions (food_id, kind, label, quantity, is_default, sort)
select food_id, kind, label, quantity, is_default, sort from portions
on conflict (food_id, kind, quantity) do update set
  label = excluded.label, is_default = food_portions.is_default or excluded.is_default;

-- Relabel old serving volumes for the drinks normalized to millilitres above.
update public.food_portions p
set label = regexp_replace(p.label, ' g\)$', ' ml)')
from public.foods f
where p.food_id = f.id and p.kind = 'serving' and p.label ~ '^Porce \([0-9,.]+ g\)$'
  and f.source = 'off' and f.base_unit = 'ml' and 'en:energy-drinks' = any (f.categories)
  and exists (
    select from public.food_portions package
    where package.food_id = f.id and package.kind = 'package' and package.label ~ '^1 (plechovka|láhev) \([0-9]+ ml\)$'
  );

-- Backfill exactly matched CZ/SK products from the bounded regional snapshot.
with candidates as materialized (
  select f.id as food_id, r.id as raw_id, food_import.off_image_url(r.data) as image_url
  from food_import.czsk_raw r
  join public.foods f on f.source = 'off' and f.source_ref = r.data ->> 'code'
  where f.retired_at is null and nullif(f.image_url, '') is null and r.data ? 'images'
), photos as (
  select distinct on (food_id) food_id, image_url
  from candidates
  where image_url is not null
  order by food_id, raw_id desc
)
update public.foods f
set image_url = photos.image_url
from photos
where f.id = photos.food_id and nullif(f.image_url, '') is null;
