-- Manually reviewed Open Food Facts uploads without a selected product photo (CC BY-SA 3.0).
update public.foods f
set image_url = 'https://images.openfoodfacts.org/images/products/' || photos.path
from (
  values
    ('4056489068280', '405/648/906/8280/1.400.jpg'),
    ('4061445145004', '406/144/514/5004/1.400.jpg'),
    ('8586006390564', '858/600/639/0564/1.400.jpg'),
    ('8586009251299', '858/600/925/1299/1.400.jpg'),
    ('8586020102884', '858/602/010/2884/1.400.jpg'),
    ('8594199712315', '859/419/971/2315/1.400.jpg'),
    ('8595016553340', '859/501/655/3340/1.400.jpg')
) as photos(code, path)
where f.source = 'off' and f.source_ref = photos.code
  and f.retired_at is null and nullif(f.image_url, '') is null;
