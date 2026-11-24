-- Czech catalogue entries from verified single foods in the private Open Food Facts dump.
-- Source references retain the OFF code and the nutrition is a snapshot in the existing display units.
-- System entries survive CZ/SK catalogue refreshes. Barcode lookup stays with the original OFF products.
insert into public.foods (source, source_ref, owner_id, name, brand, kind, base_unit, image_url, categories, nutrients)
select 'system', f.source_ref, null, f.name, f.brand, 'food', 'g', f.image_url, f.categories, f.nutrients
from (values
  ('off:2902266001334', 'Banán', null, 'https://images.openfoodfacts.org/images/products/290/226/600/1334/front_es.3.400.jpg',
    array['běžné potraviny', 'ovoce'],
    '{
      "added-sugars": 0, "beta-carotene": 28.5, "calcium": 5.1, "carbohydrates": 19.7, "copper": 0.06,
      "energy-kcal": 90.5, "energy-kj": 383, "fat": 0.25, "fiber": 2.7, "fructose": 3.8,
      "galactose": 0, "glucose": 3.9, "cholesterol": 0, "iodine": 10, "iron": 0.2,
      "lactose": 0.1, "magnesium": 28, "maltose": 0.1, "manganese": 0.36, "pantothenic-acid": 0.31,
      "phosphorus": 29, "phylloquinone": 0.4, "polyols": 0.25, "potassium": 320, "proteins": 1.06,
      "salt": 0.0063, "saturated-fat": 0.005, "selenium": 10, "sodium": 2.5, "starch": 3.8,
      "sucrose": 7.9, "sugars": 15.6, "vitamin-b1": 0.054, "vitamin-b2": 0.005, "vitamin-b6": 0.18,
      "vitamin-b9": 19, "vitamin-c": 7.16, "vitamin-e": 0.04, "vitamin-pp": 0.39, "water": 75.8,
      "zinc": 0.14
    }'::jsonb),
  ('off:0059749938853', 'Jablko', null, 'https://images.openfoodfacts.org/images/products/005/974/993/8853/front_fr.3.400.jpg',
    array['běžné potraviny', 'ovoce'],
    '{
      "carbohydrates": 13.7681, "energy-kcal": 50.7, "energy-kj": 256.4, "fat": 0, "fiber": 2.1739,
      "proteins": 0.2899, "salt": 0, "saturated-fat": 0, "sodium": 0
    }'::jsonb),
  ('off:29304684', 'Kuřecí prsa syrová bez kůže', 'M&S', 'https://images.openfoodfacts.org/images/products/29304684/front_en.3.400.jpg',
    array['běžné potraviny', 'maso'],
    '{
      "carbohydrates": 0.1, "energy-kcal": 108, "energy-kj": 463.2, "fat": 1.2, "fiber": 0.5,
      "proteins": 24.3, "salt": 0.13, "saturated-fat": 0.4, "sodium": 52, "sugars": 0.1
    }'::jsonb),
  ('off:2184240002708', 'Vařené brambory', 'Anna''s Best', null,
    array['běžné potraviny', 'zelenina'],
    '{
      "carbohydrates": 16, "energy-kcal": 77, "energy-kj": 322.8, "fat": 0, "fiber": 2.1,
      "proteins": 2, "salt": 0, "saturated-fat": 0, "sodium": 0, "sugars": 0.7
    }'::jsonb),
  ('off:3338510250163', 'Brambory vařené v páře', null, 'https://images.openfoodfacts.org/images/products/333/851/025/0163/front_fr.8.400.jpg',
    array['běžné potraviny', 'zelenina'],
    '{
      "carbohydrates": 0, "energy-kcal": 82, "energy-kj": 326.7, "fat": 0.1, "proteins": 19,
      "salt": 0, "saturated-fat": 0, "sodium": 0, "sugars": 0
    }'::jsonb),
  ('off:0693317450028', 'Mrkev syrová', null, 'https://images.openfoodfacts.org/images/products/069/331/745/0028/front_fr.3.400.jpg',
    array['běžné potraviny', 'zelenina'],
    '{
      "carbohydrates": 7.59, "energy-kcal": 40.2, "energy-kj": 179.8, "fat": 0.5, "fiber": 2.7,
      "proteins": 0.63, "salt": 0.275, "saturated-fat": 0.01, "sodium": 110, "sugars": 6
    }'::jsonb),
  ('off:01695977', 'Brokolice syrová', 'Sainsbury''s', 'https://images.openfoodfacts.org/images/products/01695977/front_en.4.400.jpg',
    array['běžné potraviny', 'zelenina'],
    '{
      "added-sugars": 0, "beta-carotene": 439.698, "butyric-acid": 0, "calcium": 55.9062, "capric-acid": 0,
      "caproic-acid": 0, "caprylic-acid": 0, "carbohydrates": 3.25, "copper": 0.0719, "docosahexaenoic-acid": 0,
      "eicosapentaenoic-acid": 0, "energy-kcal": 43.8, "energy-kj": 182.6, "fat": 0.625, "fiber": 4,
      "fructose": 0.8891, "galactose": 0, "glucose": 0.5846, "chloride": 108.402, "cholesterol": 0,
      "iodine": 0.9744, "iron": 0.9257, "lactose": 0.1827, "lauric-acid": 0, "magnesium": 26.6742,
      "maltose": 0.1827, "manganese": 0.4872, "monounsaturated-fat": 0.0268, "myristic-acid": 0.0012, "palmitic-acid": 0.0463,
      "pantothenic-acid": 0.95, "phosphorus": 93.177, "phylloquinone": 220.458, "polyols": 0, "polyunsaturated-fat": 0.1949,
      "potassium": 434.826, "proteins": 4.25, "salt": 0.025, "saturated-fat": 0.125, "selenium": 0.7308,
      "sodium": 10, "starch": 0, "stearic-acid": 0.0079, "sucrose": 0.2192, "sugars": 1.875,
      "vitamin-b1": 0.0901, "vitamin-b2": 0.1462, "vitamin-b6": 0.2071, "vitamin-b9": 186.354, "vitamin-c": 129.108,
      "vitamin-e": 1.2667, "vitamin-pp": 0.9988, "zinc": 0.4872
    }'::jsonb),
  ('off:01158595', 'Salátová okurka', 'Waitrose', 'https://images.openfoodfacts.org/images/products/01158595/front_en.3.400.jpg',
    array['běžné potraviny', 'zelenina'],
    '{
      "added-sugars": 0, "beta-carotene": 45, "calcium": 19.2, "carbohydrates": 2.54, "copper": 0.026,
      "energy-kcal": 15.6, "energy-kj": 65.8, "fat": 0.11, "fiber": 0.6, "fructose": 0.79,
      "galactose": 0, "glucose": 0.54, "cholesterol": 0, "iodine": 0.3, "iron": 0.13,
      "lactose": 0, "magnesium": 13.6, "maltose": 0.01, "manganese": 0.085, "pantothenic-acid": 0.28,
      "phosphorus": 24.7, "phylloquinone": 16.4, "polyols": 0.039, "potassium": 157, "proteins": 0.64,
      "salt": 0.012, "saturated-fat": 0.035, "selenium": 5, "sodium": 4.8, "starch": 0.83,
      "sucrose": 0.03, "sugars": 1.67, "vitamin-b1": 0.022, "vitamin-b2": 0.025, "vitamin-b6": 0.037,
      "vitamin-b9": 12.3, "vitamin-c": 8.25, "vitamin-e": 0.09, "vitamin-pp": 0.15, "water": 96,
      "zinc": 0.095
    }'::jsonb),
  ('off:0039779020049', 'Slepičí vejce syrové', 'Kwik Trip', 'https://images.openfoodfacts.org/images/products/003/977/902/0049/front_en.21.400.jpg',
    array['běžné potraviny', 'vejce'],
    '{
      "calcium": 56, "carbohydrates": 0, "energy-kcal": 140, "energy-kj": 574, "fat": 10,
      "cholesterol": 370, "iron": 2.16, "potassium": 138, "proteins": 12, "salt": 0.35,
      "saturated-fat": 3, "sodium": 140, "vitamin-d": 1.2
    }'::jsonb)
) as f(source_ref, name, brand, image_url, categories, nutrients)
on conflict (source, source_ref) do nothing;
