alter table food_import.reference_foods
  drop constraint reference_foods_image_url_check,
  add constraint reference_foods_image_url_check
    check (
      image_url like 'https://upload.wikimedia.org/wikipedia/commons/%'
      or image_url like 'https://thumb.wikimedia.org/wikipedia/commons/thumb/%'
    );
