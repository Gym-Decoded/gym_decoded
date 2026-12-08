-- Replace the water photo with a cleaner flat water-drop icon (Wikimedia Commons).
update public.foods
set image_url = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Circle-icons-water.svg/330px-Circle-icons-water.svg.png'
where source = 'system' and source_ref in ('water', 'bls4:N110000');

update food_import.reference_foods
set image_url = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Circle-icons-water.svg/330px-Circle-icons-water.svg.png',
    image_credit = 'Circle-icons-water – I am Bob, GPL, via Wikimedia Commons'
where source_ref = 'bls4:N110000';
