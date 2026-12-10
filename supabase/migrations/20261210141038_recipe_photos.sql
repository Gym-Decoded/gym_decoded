alter table public.recipes
  add column photo_data text,
  add constraint recipes_photo_data_check check (
    photo_data is null or (
      octet_length(photo_data) <= 54639
      and photo_data ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$'
      and length(rtrim(split_part(photo_data, ',', 2), '=')) <= 54614
    )
  );

comment on column public.recipes.photo_data is
  'Optional WebP or JPEG data URL. The client resizes and re-encodes photos, with a 40 KiB image limit.';

grant update (photo_data) on public.recipes to authenticated;
