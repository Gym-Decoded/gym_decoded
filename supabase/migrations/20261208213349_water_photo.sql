-- Water used a flaticon.com URL, which the app's FoodImage allow-list (OFF / Wikimedia Commons) rejects.
update public.foods
set image_url = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Blue_glass_with_carbonated_water.jpg/330px-Blue_glass_with_carbonated_water.jpg'
where source = 'system' and source_ref in ('water', 'bls4:N110000');

update food_import.reference_foods
set image_url = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Blue_glass_with_carbonated_water.jpg/330px-Blue_glass_with_carbonated_water.jpg',
    image_credit = 'Blue glass with carbonated water – Wikimedia Commons, CC0'
where source_ref = 'bls4:N110000';
