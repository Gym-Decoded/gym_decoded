-- One implementation per rule:
-- * every RPC keyed by a client request id takes private.lock_client_request before looking up its earlier result,
-- * get_cart and place_order price the cart with private.cart_quote,
-- * the diary and the friend snapshot pick the nutrition target with private.target_on.

-- ---------------------------------------------------------------------------
-- Idempotent diary and routine writes
-- ---------------------------------------------------------------------------

create or replace function public.log_food(
  p_food_id bigint,
  p_meal public.meal_type,
  p_quantity numeric default null,
  p_servings numeric default 1,
  p_portion_id bigint default null,
  p_days date[] default null,
  p_source public.log_source default 'manual',
  p_client_request_id uuid default null
)
returns setof public.food_log_entries
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_quantity numeric := p_quantity;
begin
  perform private.lock_client_request(p_client_request_id);
  if p_client_request_id is not null and exists (
    select 1 from public.food_log_entries e where e.user_id = v_uid and e.client_request_id = p_client_request_id
  ) then
    return query select e.* from public.food_log_entries e
      where e.user_id = v_uid and e.client_request_id = p_client_request_id order by e.logged_on;
    return;
  end if;

  if v_quantity is null and p_portion_id is not null then
    select quantity into v_quantity from public.food_portions where id = p_portion_id and food_id = p_food_id;
  end if;
  if v_quantity is not null and (v_quantity <= 0 or v_quantity > 100000) then
    raise exception 'Quantity must be between 0 and 100000' using errcode = '22023';
  end if;

  return query
  insert into public.food_log_entries (logged_on, meal, food_id, portion_id, quantity, servings, source, client_request_id)
  select d, p_meal, p_food_id, p_portion_id, coalesce(v_quantity, 100), coalesce(p_servings, 1),
         coalesce(p_source, 'manual'), p_client_request_id
  from unnest(private.log_days(p_days)) as d
  returning *;
end
$$;

create or replace function public.log_custom_meal(
  p_name text,
  p_meal public.meal_type,
  p_items jsonb,
  p_days date[] default null,
  p_save boolean default false,
  p_saved_meal_id bigint default null,
  p_source public.log_source default null,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_saved_meal_id bigint := p_saved_meal_id;
  v_source public.log_source := coalesce(
    p_source,
    case when p_saved_meal_id is null then 'custom_meal' else 'saved_meal' end::public.log_source
  );
  v_day date;
  v_group_id bigint;
  v_group_ids bigint[] := '{}';
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'p_items must be a non-empty JSON array' using errcode = '22023';
  end if;

  perform private.lock_client_request(p_client_request_id);
  if p_client_request_id is not null then
    select array_agg(g.id order by g.logged_on), max(g.saved_meal_id) into v_group_ids, v_saved_meal_id
    from public.food_log_groups g where g.user_id = v_uid and g.client_request_id = p_client_request_id;
    if v_group_ids is not null then
      return jsonb_build_object('saved_meal_id', v_saved_meal_id, 'group_ids', to_jsonb(v_group_ids));
    end if;
    v_group_ids := '{}';
    v_saved_meal_id := p_saved_meal_id;
  end if;

  if p_save and v_saved_meal_id is null then
    insert into public.saved_meals (name) values (p_name) returning id into v_saved_meal_id;
    insert into public.saved_meal_items (saved_meal_id, food_id, portion_id, quantity, servings, position)
    select v_saved_meal_id, (i ->> 'food_id')::bigint, (i ->> 'portion_id')::bigint,
           (i ->> 'quantity')::numeric, coalesce((i ->> 'servings')::numeric, 1), (ord - 1)::smallint
    from jsonb_array_elements(p_items) with ordinality as t (i, ord)
    where i ? 'food_id';
  end if;

  foreach v_day in array private.log_days(p_days) loop
    insert into public.food_log_groups (logged_on, meal, name, saved_meal_id, source, client_request_id)
    values (v_day, p_meal, p_name, v_saved_meal_id, v_source, p_client_request_id)
    returning id into v_group_id;

    insert into public.food_log_entries (
      logged_on, meal, group_id, food_id, portion_id, quantity, servings, name, kind, base_unit, nutrients, source
    )
    select
      v_day, p_meal, v_group_id,
      (i ->> 'food_id')::bigint,
      (i ->> 'portion_id')::bigint,
      coalesce((i ->> 'quantity')::numeric, 100),
      coalesce((i ->> 'servings')::numeric, 1),
      i ->> 'name',
      coalesce((i ->> 'kind')::public.food_kind, 'food'),
      coalesce((i ->> 'base_unit')::public.base_unit, 'g'),
      coalesce(i -> 'nutrients', '{}'::jsonb),
      v_source
    from jsonb_array_elements(p_items) as i;

    v_group_ids := v_group_ids || v_group_id;
  end loop;

  if v_saved_meal_id is not null then
    update public.saved_meals set last_logged_at = now() where id = v_saved_meal_id;
  end if;

  return jsonb_build_object('saved_meal_id', v_saved_meal_id, 'group_ids', to_jsonb(v_group_ids));
end
$$;

create or replace function public.save_workout(
  p_workout_id bigint,
  p_name text,
  p_exercises jsonb,
  p_client_request_id uuid default null
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_id bigint := p_workout_id;
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'Name must have 1-80 characters' using errcode = '22023';
  end if;
  if jsonb_typeof(p_exercises) is distinct from 'array' or jsonb_array_length(p_exercises) > 40 then
    raise exception 'p_exercises must be an array of at most 40 items' using errcode = '22023';
  end if;

  -- A retried creation updates the routine it already created.
  if v_id is null and p_client_request_id is not null then
    perform private.lock_client_request(p_client_request_id);
    select id into v_id from public.workouts where user_id = v_uid and client_request_id = p_client_request_id;
  end if;

  if v_id is null then
    insert into public.workouts (name, client_request_id, position)
    values (btrim(p_name), p_client_request_id,
            coalesce((select max(position) + 1 from public.workouts where user_id = v_uid), 0))
    returning id into v_id;
  else
    update public.workouts set name = btrim(p_name) where id = v_id and user_id = v_uid;
    if not found then
      raise exception 'Workout % not found', v_id using errcode = 'P0002';
    end if;
    delete from public.workout_exercises where workout_id = v_id and user_id = v_uid;
  end if;

  -- The left join keeps unknown exercise ids in the insert, so the RLS check still rejects them.
  insert into public.workout_exercises (workout_id, exercise_id, position, sets, rest_seconds,
    cardio_mode, target_duration_seconds, target_speed_kmh, target_incline_pct, target_level)
  select v_id, (x ->> 'exercise_id')::bigint, (ord - 1)::smallint,
         case when e.kind = 'cardio' then 1 else coalesce((x ->> 'sets')::smallint, 3) end,
         case when e.kind = 'cardio' then 0 else coalesce((x ->> 'rest_seconds')::smallint, 90) end,
         case when e.kind = 'cardio' then coalesce(x ->> 'cardio_mode', 'stopwatch') end,
         case when e.kind = 'cardio' then (x ->> 'target_duration_seconds')::integer end,
         case when e.kind = 'cardio' then (x ->> 'target_speed_kmh')::numeric end,
         case when e.kind = 'cardio' then (x ->> 'target_incline_pct')::numeric end,
         case when e.kind = 'cardio' then (x ->> 'target_level')::smallint end
  from jsonb_array_elements(p_exercises) with ordinality as t (x, ord)
  left join public.exercises e on e.id = (x ->> 'exercise_id')::bigint;

  return v_id;
end
$$;

-- ---------------------------------------------------------------------------
-- Cart pricing
-- ---------------------------------------------------------------------------

create or replace function private.cart_quote(
  p_shipping_method text,
  p_payment_method text,
  out items_total_czk integer,
  out shipping_czk integer,
  out payment_fee_czk integer,
  out delivery_days_min integer,
  out delivery_days_max integer
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_shipping public.shop_shipping_methods;
  v_payment public.shop_payment_methods;
begin
  select * into v_shipping from public.shop_shipping_methods where code = p_shipping_method and active;
  if not found then
    raise exception 'Unknown shipping method %', p_shipping_method using errcode = '22023';
  end if;
  select * into v_payment from public.shop_payment_methods where code = p_payment_method and active;
  if not found then
    raise exception 'Unknown payment method %', p_payment_method using errcode = '22023';
  end if;

  select coalesce(sum(coalesce(v.price_czk, p.price_czk) * c.quantity), 0)::integer into items_total_czk
  from public.shop_cart_items c
  join public.shop_product_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id
  where c.user_id = (select auth.uid());

  shipping_czk := case
    when items_total_czk = 0 then 0
    when v_shipping.free_from_czk is not null and items_total_czk >= v_shipping.free_from_czk then 0
    else v_shipping.price_czk
  end;
  payment_fee_czk := case when items_total_czk = 0 then 0 else v_payment.fee_czk end;
  delivery_days_min := v_shipping.delivery_days_min;
  delivery_days_max := v_shipping.delivery_days_max;
end
$$;

comment on function private.cart_quote(text, text) is
  'Prices the caller''s cart for a shipping and payment method; rejects unknown or inactive methods.';

revoke execute on function private.cart_quote(text, text) from public, anon;
grant execute on function private.cart_quote(text, text) to authenticated;

create or replace function public.get_cart(p_shipping_method text default 'address', p_payment_method text default 'cod')
returns jsonb
language sql
stable
set search_path = ''
as $$
  with items as (
    select c.id, c.variant_id, c.quantity, p.slug, p.name, col.label as color_label, col.code as color_code,
           pc.image_path, v.size, coalesce(v.price_czk, p.price_czk) as unit_price_czk,
           v.active and p.active and (v.stock is null or v.stock >= c.quantity) as available
    from public.shop_cart_items c
    join public.shop_product_variants v on v.id = c.variant_id
    join public.shop_products p on p.id = v.product_id
    join public.shop_colors col on col.code = v.color_code
    left join public.shop_product_colors pc on pc.product_id = v.product_id and pc.color_code = v.color_code
    where c.user_id = (select auth.uid())
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from items i), '[]'::jsonb),
    'items_total_czk', q.items_total_czk,
    'shipping_czk', q.shipping_czk,
    'payment_fee_czk', q.payment_fee_czk,
    'total_czk', q.items_total_czk + q.shipping_czk + q.payment_fee_czk,
    'estimated_delivery_from', current_date + q.delivery_days_min,
    'estimated_delivery_to', current_date + q.delivery_days_max
  )
  from private.cart_quote(p_shipping_method, p_payment_method) q
$$;

create or replace function private.place_order(
  p_contact jsonb,
  p_shipping_method text,
  p_payment_method text,
  p_note text,
  p_save_address boolean,
  p_client_request_id uuid,
  p_expected_total_czk integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_quote record;
  v_total integer;
  v_order_id bigint;
  v_number text;
  v_name text := btrim(coalesce(p_contact ->> 'full_name', ''));
  v_email text := lower(btrim(coalesce(p_contact ->> 'email', '')));
  v_phone text := nullif(btrim(coalesce(p_contact ->> 'phone', '')), '');
  v_street text := btrim(coalesce(p_contact ->> 'street', ''));
  v_city text := btrim(coalesce(p_contact ->> 'city', ''));
  v_postal text := btrim(coalesce(p_contact ->> 'postal_code', ''));
  v_country text := upper(coalesce(nullif(btrim(p_contact ->> 'country_code'), ''), 'CZ'));
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if p_client_request_id is not null then
    select id into v_order_id from public.shop_orders where user_id = v_uid and client_request_id = p_client_request_id;
    if found then
      return private.shop_order_payload(v_order_id);
    end if;
  end if;

  if not coalesce((select s.sales_enabled from public.shop_settings s where s.id), false) then
    raise exception 'Sales are not enabled yet' using errcode = 'P0001', hint = 'sales_disabled';
  end if;

  if char_length(v_name) < 2 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_street) < 2
     or char_length(v_city) < 2 or v_postal !~ '^\d{3} ?\d{2}$' or v_country not in ('CZ', 'SK')
     or (v_phone is not null and v_phone !~ '^\+?[0-9 ]{9,20}$') then
    raise exception 'Invalid contact details' using errcode = '22023';
  end if;

  perform 1 from public.shop_product_variants v
  join public.shop_cart_items c on c.variant_id = v.id
  where c.user_id = v_uid
  for update of v;

  select * into v_quote from private.cart_quote(p_shipping_method, p_payment_method);

  if not exists (select 1 from public.shop_cart_items where user_id = v_uid) then
    raise exception 'The cart is empty' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.shop_cart_items c
    join public.shop_product_variants v on v.id = c.variant_id
    join public.shop_products p on p.id = v.product_id
    where c.user_id = v_uid and not (v.active and p.active and (v.stock is null or v.stock >= c.quantity))
  ) then
    raise exception 'Some items are no longer available' using errcode = '22023', hint = 'unavailable';
  end if;

  v_total := v_quote.items_total_czk + v_quote.shipping_czk + v_quote.payment_fee_czk;
  if p_expected_total_czk is not null and p_expected_total_czk <> v_total then
    raise exception 'The total changed to % CZK', v_total using errcode = '22023', hint = 'price_changed';
  end if;

  v_number := 'GD-' || to_char(now() at time zone 'Europe/Prague', 'YYYY') || '-'
              || lpad(nextval('private.shop_order_number_seq')::text, 4, '0');

  insert into public.shop_orders (
    order_number, user_id, contact_name, contact_email, contact_phone, street, city, postal_code, country_code,
    shipping_method, payment_method, items_total_czk, shipping_czk, payment_fee_czk, total_czk, note,
    estimated_delivery_from, estimated_delivery_to, client_request_id
  ) values (
    v_number, v_uid, v_name, v_email, v_phone, v_street, v_city, v_postal, v_country,
    p_shipping_method, p_payment_method, v_quote.items_total_czk, v_quote.shipping_czk, v_quote.payment_fee_czk,
    v_total, nullif(btrim(p_note), ''),
    current_date + v_quote.delivery_days_min, current_date + v_quote.delivery_days_max, p_client_request_id
  )
  returning id into v_order_id;

  insert into public.shop_order_items (order_id, variant_id, product_slug, product_name, color_label, size, unit_price_czk, quantity)
  select v_order_id, v.id, p.slug, p.name, col.label, v.size, coalesce(v.price_czk, p.price_czk), c.quantity
  from public.shop_cart_items c
  join public.shop_product_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id
  join public.shop_colors col on col.code = v.color_code
  where c.user_id = v_uid
  order by c.id;

  update public.shop_product_variants v
     set stock = v.stock - c.quantity
    from public.shop_cart_items c
   where c.user_id = v_uid and c.variant_id = v.id and v.stock is not null;

  delete from public.shop_cart_items where user_id = v_uid;

  if coalesce(p_save_address, false) then
    update public.shipping_addresses set is_default = false where user_id = v_uid and is_default;
    insert into public.shipping_addresses (user_id, full_name, email, phone, street, city, postal_code, country_code, is_default)
    values (v_uid, v_name, v_email, v_phone, v_street, v_city, v_postal, v_country, true);
  end if;

  perform private.enqueue_email('order_confirmation', v_email, v_uid, private.shop_order_payload(v_order_id));

  return private.shop_order_payload(v_order_id);
end
$$;

-- ---------------------------------------------------------------------------
-- Nutrition target of a day
-- ---------------------------------------------------------------------------

create or replace function private.target_on(p_user_id uuid, p_day date)
returns public.nutrition_targets
language sql
stable
security invoker
set search_path = ''
as $$
  -- The target in effect on the day; before the first one takes effect, that first one.
  select t.*
  from public.nutrition_targets t
  where t.user_id = p_user_id
  order by (t.effective_from <= p_day) desc,
           case when t.effective_from <= p_day then t.effective_from end desc nulls last,
           t.effective_from asc
  limit 1
$$;

revoke execute on function private.target_on(uuid, date) from public, anon;
grant execute on function private.target_on(uuid, date) to authenticated;

create or replace function public.get_nutrition_target(p_day date default null)
returns public.nutrition_targets
language sql
stable
set search_path = ''
as $$
  select * from private.target_on((select auth.uid()), coalesce(p_day, private.user_today((select auth.uid()))))
$$;

create or replace function private.shared_snapshot(p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_settings public.sharing_settings;
  v_streak public.login_streaks;
  v_today date;
  v_result jsonb;
  v_weight jsonb;
  v_day jsonb;
  v_target public.nutrition_targets;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_owner is null or (v_uid <> p_owner and not private.are_friends(v_uid, p_owner)) then
    return null;
  end if;

  select * into v_profile from public.profiles where id = p_owner;
  if not found then
    return null;
  end if;
  select * into v_settings from public.sharing_settings where user_id = p_owner;
  v_today := private.user_today(p_owner);

  v_result := jsonb_build_object(
    'user_id', v_profile.id,
    'username', v_profile.username,
    'display_name', v_profile.display_name,
    'avatar_url', v_profile.avatar_url,
    'shares', jsonb_build_object(
      'weight', coalesce(v_settings.share_weight, false),
      'energy', coalesce(v_settings.share_energy, false),
      'macros', coalesce(v_settings.share_macros, false),
      'streak', coalesce(v_settings.share_streak, false)
    )
  );

  if coalesce(v_settings.share_weight, false) then
    select jsonb_build_object(
      'weight_kg', w.weight_kg,
      'measured_on', w.measured_on,
      'change_30d_kg', round(w.weight_kg - (
        select o.weight_kg from public.weight_entries o
        where o.user_id = p_owner and o.measured_on <= w.measured_on - 30
        order by o.measured_on desc, o.measured_at desc limit 1
      ), 1)
    ) into v_weight
    from public.weight_entries w
    where w.user_id = p_owner
    order by w.measured_on desc, w.measured_at desc
    limit 1;
    v_result := v_result || jsonb_build_object('weight', v_weight);
  end if;

  if coalesce(v_settings.share_energy, false) or coalesce(v_settings.share_macros, false) then
    v_target := private.target_on(p_owner, v_today);

    select jsonb_build_object(
      'energy_kcal', round(coalesce(sum(e.energy_kcal), 0)),
      'protein_g', round(coalesce(sum(e.protein_g), 0)),
      'carbs_g', round(coalesce(sum(e.carbs_g), 0)),
      'fat_g', round(coalesce(sum(e.fat_g), 0))
    ) into v_day
    from public.food_log_entries e
    where e.user_id = p_owner and e.logged_on = v_today;

    if coalesce(v_settings.share_energy, false) then
      v_result := v_result || jsonb_build_object('energy', jsonb_build_object(
        'day', v_today, 'energy_kcal', v_day -> 'energy_kcal', 'target_kcal', v_target.energy_kcal
      ));
    end if;
    if coalesce(v_settings.share_macros, false) then
      v_result := v_result || jsonb_build_object('macros', jsonb_build_object(
        'day', v_today,
        'protein_g', v_day -> 'protein_g', 'carbs_g', v_day -> 'carbs_g', 'fat_g', v_day -> 'fat_g',
        'target_protein_g', v_target.protein_g, 'target_carbs_g', v_target.carbs_g, 'target_fat_g', v_target.fat_g
      ));
    end if;
  end if;

  if coalesce(v_settings.share_streak, false) then
    select * into v_streak from public.login_streaks where user_id = p_owner;
    v_result := v_result || jsonb_build_object('streak', jsonb_build_object(
      'current', case when v_streak.last_active_on >= v_today - 1 then coalesce(v_streak.current_streak, 0) else 0 end,
      'longest', coalesce(v_streak.longest_streak, 0)
    ));
  end if;

  return v_result;
end
$$;

-- ---------------------------------------------------------------------------
-- Unused: the diary deletes water entries like any other food_log_entries row
-- ---------------------------------------------------------------------------

drop function public.remove_last_water_entry(date);
