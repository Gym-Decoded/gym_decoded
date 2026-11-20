-- Gym Decoded – clothing shop: catalogue, cart, addresses, orders (delivery to address, cash on delivery),
-- status tracking, online withdrawal within 14 days and complaints.

create type public.shop_order_status as enum ('received', 'shipped', 'delivered', 'cancelled');
create type public.shop_withdrawal_status as enum ('received', 'approved', 'refunded', 'rejected');
create type public.shop_complaint_status as enum ('received', 'in_review', 'resolved', 'rejected');
create type public.shop_complaint_resolution as enum ('repair', 'replacement', 'discount', 'withdrawal', 'other');

-- ---------------------------------------------------------------------------
-- Seller info (singleton) and checkout options
-- ---------------------------------------------------------------------------

create table public.shop_settings (
  id boolean primary key default true,
  seller_name text,
  company_id text,
  vat_id text,
  support_email text,
  support_phone text,
  returns_address text,
  updated_at timestamptz not null default now(),
  constraint shop_settings_singleton check (id)
);

comment on table public.shop_settings is 'Kontakt na prodávajícího: name, IČO, support contact and the address for returns and complaints.';

insert into public.shop_settings (id) values (true);

create table public.shop_shipping_methods (
  code text primary key,
  name text not null,
  price_czk integer not null,
  free_from_czk integer,
  delivery_days_min smallint not null default 2,
  delivery_days_max smallint not null default 3,
  active boolean not null default true,
  sort smallint not null default 0,
  constraint shop_shipping_methods_price check (price_czk >= 0 and (free_from_czk is null or free_from_czk > 0)),
  constraint shop_shipping_methods_days check (delivery_days_min between 0 and 30 and delivery_days_max >= delivery_days_min)
);

create table public.shop_payment_methods (
  code text primary key,
  name text not null,
  fee_czk integer not null default 0,
  active boolean not null default true,
  sort smallint not null default 0,
  constraint shop_payment_methods_fee check (fee_czk >= 0)
);

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------

create table public.shop_colors (
  code text primary key,
  label text not null,
  swatch text not null,
  constraint shop_colors_swatch check (swatch ~ '^#[0-9a-fA-F]{6}$')
);

create table public.shop_collections (
  slug text primary key,
  name text not null,
  description text,
  sort smallint not null default 0,
  active boolean not null default true
);

create table public.shop_products (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  description text,
  fit text,
  price_czk integer not null,
  material_composition text,
  product_identifier text,
  manufacturer text,
  care_instructions text,
  active boolean not null default true,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_products_price check (price_czk > 0)
);

comment on column public.shop_products.material_composition is 'Složení vláken (EU 1007/2011); manufacturer / product_identifier / care_instructions cover GPSR product information.';

create trigger shop_products_set_updated_at before update on public.shop_products
  for each row execute function private.set_updated_at();

create table public.shop_product_collections (
  collection_slug text not null references public.shop_collections (slug) on delete cascade,
  product_id bigint not null references public.shop_products (id) on delete cascade,
  sort smallint not null default 0,
  primary key (collection_slug, product_id)
);

create index shop_product_collections_product_id_idx on public.shop_product_collections (product_id);

create table public.shop_product_colors (
  product_id bigint not null references public.shop_products (id) on delete cascade,
  color_code text not null references public.shop_colors (code),
  image_path text,
  figma_node_id text,
  is_default boolean not null default false,
  sort smallint not null default 0,
  primary key (product_id, color_code)
);

create index shop_product_colors_color_code_idx on public.shop_product_colors (color_code);
create unique index shop_product_colors_one_default_idx on public.shop_product_colors (product_id) where is_default;

create table public.shop_product_variants (
  id bigint generated always as identity primary key,
  product_id bigint not null,
  color_code text not null,
  size text not null,
  sku text not null unique,
  price_czk integer,
  stock integer,
  active boolean not null default true,
  constraint shop_product_variants_color_fkey foreign key (product_id, color_code)
    references public.shop_product_colors (product_id, color_code) on delete cascade,
  constraint shop_product_variants_unique unique (product_id, color_code, size),
  constraint shop_product_variants_size check (size in ('XS', 'S', 'M', 'L', 'XL', 'XXL', 'UNI')),
  constraint shop_product_variants_price check (price_czk is null or price_czk > 0),
  constraint shop_product_variants_stock check (stock is null or stock >= 0)
);

comment on column public.shop_product_variants.stock is 'Pieces in stock; null = not tracked.';
comment on column public.shop_product_variants.size is 'UNI = one size (e.g. adjustable cap).';

create index shop_product_variants_product_color_idx on public.shop_product_variants (product_id, color_code);

create view public.shop_catalog
with (security_invoker = true)
as
select
  p.id, p.slug, p.name, p.description, p.fit, p.price_czk, p.sort,
  p.material_composition, p.product_identifier, p.manufacturer, p.care_instructions,
  coalesce((
    select array_agg(pc.collection_slug order by pc.sort)
    from public.shop_product_collections pc where pc.product_id = p.id
  ), '{}') as collections,
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'code', c.code, 'label', c.label, 'swatch', c.swatch, 'image_path', col.image_path, 'is_default', col.is_default,
      'variants', (
        select jsonb_agg(jsonb_build_object(
          'id', v.id, 'size', v.size, 'sku', v.sku, 'price_czk', coalesce(v.price_czk, p.price_czk),
          'available', v.active and (v.stock is null or v.stock > 0)
        ) order by array_position(array['XS', 'S', 'M', 'L', 'XL', 'XXL', 'UNI'], v.size))
        from public.shop_product_variants v
        where v.product_id = p.id and v.color_code = col.color_code and v.active
      )
    ) order by col.is_default desc, col.sort)
    from public.shop_product_colors col join public.shop_colors c on c.code = col.color_code
    where col.product_id = p.id
  ), '[]'::jsonb) as colors
from public.shop_products p
where p.active;

-- ---------------------------------------------------------------------------
-- Cart and saved delivery addresses
-- ---------------------------------------------------------------------------

create table public.shop_cart_items (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  variant_id bigint not null references public.shop_product_variants (id) on delete cascade,
  quantity smallint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shop_cart_items_unique unique (user_id, variant_id),
  constraint shop_cart_items_quantity check (quantity between 1 and 10)
);

create index shop_cart_items_variant_id_idx on public.shop_cart_items (variant_id);

create trigger shop_cart_items_set_updated_at before update on public.shop_cart_items
  for each row execute function private.set_updated_at();

create table public.shipping_addresses (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  street text not null,
  city text not null,
  postal_code text not null,
  country_code text not null default 'CZ',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shipping_addresses_name check (char_length(btrim(full_name)) between 2 and 120),
  constraint shipping_addresses_email check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint shipping_addresses_phone check (phone is null or phone ~ '^\+?[0-9 ]{9,20}$'),
  constraint shipping_addresses_street check (char_length(btrim(street)) between 2 and 200),
  constraint shipping_addresses_city check (char_length(btrim(city)) between 2 and 100),
  constraint shipping_addresses_postal_code check (postal_code ~ '^\d{3} ?\d{2}$'),
  constraint shipping_addresses_country check (country_code in ('CZ', 'SK'))
);

create index shipping_addresses_user_id_idx on public.shipping_addresses (user_id);
create unique index shipping_addresses_one_default_idx on public.shipping_addresses (user_id) where is_default;

create trigger shipping_addresses_set_updated_at before update on public.shipping_addresses
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create sequence private.shop_order_number_seq start 1001;
create sequence private.shop_complaint_number_seq start 1;

create table public.shop_orders (
  id bigint generated always as identity primary key,
  order_number text not null unique,
  user_id uuid references public.profiles (id) on delete set null,
  status public.shop_order_status not null default 'received',
  contact_name text not null,
  contact_email text not null,
  contact_phone text,
  street text not null,
  city text not null,
  postal_code text not null,
  country_code text not null,
  shipping_method text not null references public.shop_shipping_methods (code),
  payment_method text not null references public.shop_payment_methods (code),
  items_total_czk integer not null,
  shipping_czk integer not null,
  payment_fee_czk integer not null default 0,
  total_czk integer not null,
  note text,
  carrier text,
  tracking_number text,
  tracking_url text,
  estimated_delivery_from date,
  estimated_delivery_to date,
  placed_at timestamptz not null default now(),
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint shop_orders_total check (total_czk = items_total_czk + shipping_czk + payment_fee_czk),
  constraint shop_orders_note_length check (char_length(note) <= 1000)
);

comment on table public.shop_orders is 'Orders keep a snapshot of contact details and prices. user_id becomes null when the account is deleted (accounting records stay).';

create index shop_orders_user_idx on public.shop_orders (user_id, placed_at desc);
create index shop_orders_status_idx on public.shop_orders (status, placed_at desc);
create index shop_orders_shipping_method_idx on public.shop_orders (shipping_method);
create index shop_orders_payment_method_idx on public.shop_orders (payment_method);

create trigger shop_orders_set_updated_at before update on public.shop_orders
  for each row execute function private.set_updated_at();

create table public.shop_order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.shop_orders (id) on delete cascade,
  variant_id bigint references public.shop_product_variants (id) on delete set null,
  product_slug text not null,
  product_name text not null,
  color_label text not null,
  size text not null,
  unit_price_czk integer not null,
  quantity smallint not null,
  line_total_czk integer generated always as (unit_price_czk * quantity) stored,
  constraint shop_order_items_quantity check (quantity between 1 and 10),
  constraint shop_order_items_price check (unit_price_czk > 0)
);

create index shop_order_items_order_id_idx on public.shop_order_items (order_id);
create index shop_order_items_variant_id_idx on public.shop_order_items (variant_id);

create table public.shop_order_status_history (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.shop_orders (id) on delete cascade,
  status public.shop_order_status not null,
  note text,
  created_at timestamptz not null default now()
);

create index shop_order_status_history_order_idx on public.shop_order_status_history (order_id, created_at);

create or replace function private.shop_order_payload(p_order_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(o) || jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.id) from public.shop_order_items i where i.order_id = o.id
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('status', h.status, 'note', h.note, 'created_at', h.created_at) order by h.created_at)
      from public.shop_order_status_history h where h.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.shop_orders o
  where o.id = p_order_id
    and (o.user_id = auth.uid() or private.is_admin() or auth.uid() is null)
$$;

revoke execute on function private.shop_order_payload(bigint) from public, anon;
grant execute on function private.shop_order_payload(bigint) to authenticated, service_role;

create or replace function private.shop_orders_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.shop_order_status_history (order_id, status) values (new.id, new.status);
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('shipped', 'delivered', 'cancelled') then
    perform private.enqueue_email('order_' || new.status::text, new.contact_email, new.user_id, private.shop_order_payload(new.id));
  end if;
  return null;
end
$$;

revoke execute on function private.shop_orders_after_write() from public, anon, authenticated;

create trigger shop_orders_after_write after insert or update of status on public.shop_orders
  for each row execute function private.shop_orders_after_write();

create or replace function private.shop_orders_before_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    case new.status
      when 'shipped' then new.shipped_at := coalesce(new.shipped_at, now());
      when 'delivered' then
        new.shipped_at := coalesce(new.shipped_at, now());
        new.delivered_at := coalesce(new.delivered_at, now());
      when 'cancelled' then new.cancelled_at := coalesce(new.cancelled_at, now());
      else null;
    end case;
  end if;
  return new;
end
$$;

create trigger shop_orders_before_status before update of status on public.shop_orders
  for each row execute function private.shop_orders_before_status();

-- ---------------------------------------------------------------------------
-- Withdrawals (online odstoupení od smlouvy) and complaints (reklamace)
-- ---------------------------------------------------------------------------

create table public.shop_withdrawals (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.shop_orders (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  status public.shop_withdrawal_status not null default 'received',
  reason text,
  bank_account text,
  contact_email text not null,
  refund_czk integer,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint shop_withdrawals_reason_length check (char_length(reason) <= 2000),
  constraint shop_withdrawals_refund check (refund_czk is null or refund_czk >= 0)
);

create index shop_withdrawals_order_id_idx on public.shop_withdrawals (order_id);
create index shop_withdrawals_user_id_idx on public.shop_withdrawals (user_id, created_at desc);

create table public.shop_withdrawal_items (
  withdrawal_id bigint not null references public.shop_withdrawals (id) on delete cascade,
  order_item_id bigint not null references public.shop_order_items (id) on delete cascade,
  quantity smallint not null,
  primary key (withdrawal_id, order_item_id),
  constraint shop_withdrawal_items_quantity check (quantity between 1 and 10)
);

create index shop_withdrawal_items_order_item_id_idx on public.shop_withdrawal_items (order_item_id);

create table public.shop_complaints (
  id bigint generated always as identity primary key,
  complaint_number text not null unique,
  order_id bigint not null references public.shop_orders (id) on delete cascade,
  order_item_id bigint not null references public.shop_order_items (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  description text not null,
  requested_resolution public.shop_complaint_resolution not null,
  custom_request text,
  contact_email text not null,
  photo_paths text[] not null default '{}',
  status public.shop_complaint_status not null default 'received',
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint shop_complaints_description check (char_length(btrim(description)) between 10 and 4000),
  constraint shop_complaints_photos check (cardinality(photo_paths) <= 6)
);

create index shop_complaints_order_id_idx on public.shop_complaints (order_id);
create index shop_complaints_order_item_id_idx on public.shop_complaints (order_item_id);
create index shop_complaints_user_id_idx on public.shop_complaints (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.shop_settings enable row level security;
alter table public.shop_shipping_methods enable row level security;
alter table public.shop_payment_methods enable row level security;
alter table public.shop_colors enable row level security;
alter table public.shop_collections enable row level security;
alter table public.shop_products enable row level security;
alter table public.shop_product_collections enable row level security;
alter table public.shop_product_colors enable row level security;
alter table public.shop_product_variants enable row level security;
alter table public.shop_cart_items enable row level security;
alter table public.shipping_addresses enable row level security;
alter table public.shop_orders enable row level security;
alter table public.shop_order_items enable row level security;
alter table public.shop_order_status_history enable row level security;
alter table public.shop_withdrawals enable row level security;
alter table public.shop_withdrawal_items enable row level security;
alter table public.shop_complaints enable row level security;

-- Public catalogue (the web shop can be browsed without an account); admins manage it.
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'shop_settings', 'shop_shipping_methods', 'shop_payment_methods', 'shop_colors', 'shop_collections',
    'shop_products', 'shop_product_collections', 'shop_product_colors', 'shop_product_variants'
  ] loop
    execute format('create policy "Anyone can read the catalogue" on public.%I for select to anon, authenticated using (true)', v_table);
    execute format('create policy "Admins manage the catalogue" on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', v_table);
    execute format('revoke all on public.%I from anon, authenticated', v_table);
    execute format('grant select on public.%I to anon, authenticated', v_table);
    execute format('grant insert, update, delete on public.%I to authenticated', v_table);
  end loop;
end
$$;

revoke all on public.shop_catalog from anon, authenticated;
grant select on public.shop_catalog to anon, authenticated;

create policy "Owner can read cart" on public.shop_cart_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can add to cart" on public.shop_cart_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can change cart" on public.shop_cart_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can remove from cart" on public.shop_cart_items
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.shop_cart_items from anon, authenticated;
grant select, delete on public.shop_cart_items to authenticated;
grant insert (variant_id, quantity) on public.shop_cart_items to authenticated;
grant update (quantity) on public.shop_cart_items to authenticated;

create policy "Owner can read addresses" on public.shipping_addresses
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can add addresses" on public.shipping_addresses
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can edit addresses" on public.shipping_addresses
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete addresses" on public.shipping_addresses
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.shipping_addresses from anon, authenticated;
grant select, delete on public.shipping_addresses to authenticated;
grant insert (full_name, email, phone, street, city, postal_code, country_code, is_default) on public.shipping_addresses to authenticated;
grant update (full_name, email, phone, street, city, postal_code, country_code, is_default) on public.shipping_addresses to authenticated;

create policy "Customers read their orders, admins read all" on public.shop_orders
  for select to authenticated using ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "Admins update orders" on public.shop_orders
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "Customers read their order items" on public.shop_order_items
  for select to authenticated
  using (exists (select 1 from public.shop_orders o where o.id = order_id));
create policy "Customers read their order history" on public.shop_order_status_history
  for select to authenticated
  using (exists (select 1 from public.shop_orders o where o.id = order_id));

create policy "Customers read their withdrawals, admins read all" on public.shop_withdrawals
  for select to authenticated using ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "Admins update withdrawals" on public.shop_withdrawals
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Customers read their withdrawal items" on public.shop_withdrawal_items
  for select to authenticated
  using (exists (select 1 from public.shop_withdrawals w where w.id = withdrawal_id));

create policy "Customers read their complaints, admins read all" on public.shop_complaints
  for select to authenticated using ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "Admins update complaints" on public.shop_complaints
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

revoke all on public.shop_orders, public.shop_order_items, public.shop_order_status_history,
  public.shop_withdrawals, public.shop_withdrawal_items, public.shop_complaints from anon, authenticated;
grant select on public.shop_orders, public.shop_order_items, public.shop_order_status_history,
  public.shop_withdrawals, public.shop_withdrawal_items, public.shop_complaints to authenticated;
-- Only admins pass the UPDATE policies; these columns cover fulfilment.
grant update (status, carrier, tracking_number, tracking_url, estimated_delivery_from, estimated_delivery_to)
  on public.shop_orders to authenticated;
grant update (status, refund_czk, resolved_at) on public.shop_withdrawals to authenticated;
grant update (status, resolution_note, resolved_at) on public.shop_complaints to authenticated;

-- ---------------------------------------------------------------------------
-- Cart & checkout RPCs
-- ---------------------------------------------------------------------------

create or replace function public.get_cart(p_shipping_method text default 'address', p_payment_method text default 'cod')
returns jsonb
language sql
stable
security invoker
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
  ),
  totals as (
    select coalesce(sum(unit_price_czk * quantity), 0)::integer as items_total from items
  ),
  costs as (
    select
      t.items_total,
      case when t.items_total = 0 then 0
           when s.free_from_czk is not null and t.items_total >= s.free_from_czk then 0
           else coalesce(s.price_czk, 0) end as shipping,
      case when t.items_total = 0 then 0 else coalesce(pm.fee_czk, 0) end as payment_fee,
      s.delivery_days_min, s.delivery_days_max
    from totals t
    left join public.shop_shipping_methods s on s.code = p_shipping_method and s.active
    left join public.shop_payment_methods pm on pm.code = p_payment_method and pm.active
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from items i), '[]'::jsonb),
    'items_total_czk', c.items_total,
    'shipping_czk', c.shipping,
    'payment_fee_czk', c.payment_fee,
    'total_czk', c.items_total + c.shipping + c.payment_fee,
    'estimated_delivery_from', current_date + c.delivery_days_min,
    'estimated_delivery_to', current_date + c.delivery_days_max
  )
  from costs c
$$;

create or replace function private.place_order(
  p_contact jsonb,
  p_shipping_method text,
  p_payment_method text,
  p_note text,
  p_save_address boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_shipping public.shop_shipping_methods;
  v_payment public.shop_payment_methods;
  v_items_total integer;
  v_shipping_czk integer;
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
  if char_length(v_name) < 2 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_street) < 2
     or char_length(v_city) < 2 or v_postal !~ '^\d{3} ?\d{2}$' or v_country not in ('CZ', 'SK')
     or (v_phone is not null and v_phone !~ '^\+?[0-9 ]{9,20}$') then
    raise exception 'Invalid contact details' using errcode = '22023';
  end if;

  select * into v_shipping from public.shop_shipping_methods where code = p_shipping_method and active;
  if not found then
    raise exception 'Unknown shipping method %', p_shipping_method using errcode = '22023';
  end if;
  select * into v_payment from public.shop_payment_methods where code = p_payment_method and active;
  if not found then
    raise exception 'Unknown payment method %', p_payment_method using errcode = '22023';
  end if;

  -- Lock the variants so concurrent orders cannot oversell tracked stock.
  perform 1 from public.shop_product_variants v
  join public.shop_cart_items c on c.variant_id = v.id
  where c.user_id = v_uid
  for update of v;

  if not exists (select 1 from public.shop_cart_items where user_id = v_uid) then
    raise exception 'The cart is empty' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.shop_cart_items c
    join public.shop_product_variants v on v.id = c.variant_id
    join public.shop_products p on p.id = v.product_id
    where c.user_id = v_uid and not (v.active and p.active and (v.stock is null or v.stock >= c.quantity))
  ) then
    raise exception 'Some items are no longer available' using errcode = '22023';
  end if;

  select sum(coalesce(v.price_czk, p.price_czk) * c.quantity)::integer into v_items_total
  from public.shop_cart_items c
  join public.shop_product_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id
  where c.user_id = v_uid;

  v_shipping_czk := case
    when v_shipping.free_from_czk is not null and v_items_total >= v_shipping.free_from_czk then 0
    else v_shipping.price_czk
  end;

  v_number := 'GD-' || to_char(now() at time zone 'Europe/Prague', 'YYYY') || '-'
              || lpad(nextval('private.shop_order_number_seq')::text, 4, '0');

  insert into public.shop_orders (
    order_number, user_id, contact_name, contact_email, contact_phone, street, city, postal_code, country_code,
    shipping_method, payment_method, items_total_czk, shipping_czk, payment_fee_czk, total_czk, note,
    estimated_delivery_from, estimated_delivery_to
  ) values (
    v_number, v_uid, v_name, v_email, v_phone, v_street, v_city, v_postal, v_country,
    v_shipping.code, v_payment.code, v_items_total, v_shipping_czk, v_payment.fee_czk,
    v_items_total + v_shipping_czk + v_payment.fee_czk, nullif(btrim(p_note), ''),
    current_date + v_shipping.delivery_days_min, current_date + v_shipping.delivery_days_max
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

revoke execute on function private.place_order(jsonb, text, text, text, boolean) from public, anon;
grant execute on function private.place_order(jsonb, text, text, text, boolean) to authenticated;

create or replace function public.place_order(
  p_contact jsonb,
  p_shipping_method text default 'address',
  p_payment_method text default 'cod',
  p_note text default null,
  p_save_address boolean default false
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.place_order(p_contact, p_shipping_method, p_payment_method, p_note, p_save_address)
$$;

comment on function public.place_order(jsonb, text, text, text, boolean) is
  'Creates an order from the cart. p_contact: {full_name, email, phone?, street, city, postal_code, country_code?}. Prices come from the catalogue, never from the client.';

create or replace function public.get_order(p_order_id bigint)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.shop_order_payload(o.id)
  from public.shop_orders o
  where o.id = p_order_id
$$;

create or replace function private.submit_withdrawal(
  p_order_id bigint,
  p_items jsonb,
  p_bank_account text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.shop_orders;
  v_withdrawal_id bigint;
  v_result jsonb;
begin
  select * into v_order from public.shop_orders where id = p_order_id and user_id = v_uid for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'The order was cancelled' using errcode = '22023';
  end if;
  if v_order.delivered_at is not null and v_order.delivered_at < now() - interval '14 days' then
    raise exception 'The 14-day withdrawal period has ended' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Select at least one item' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) i
    left join public.shop_order_items oi on oi.id = (i ->> 'order_item_id')::bigint and oi.order_id = p_order_id
    where oi.id is null
       or coalesce((i ->> 'quantity')::integer, oi.quantity) < 1
       or coalesce((i ->> 'quantity')::integer, oi.quantity) + coalesce((
            select sum(wi.quantity) from public.shop_withdrawal_items wi
            join public.shop_withdrawals w on w.id = wi.withdrawal_id
            where wi.order_item_id = oi.id and w.status <> 'rejected'
          ), 0) > oi.quantity
  ) then
    raise exception 'Invalid items or quantities' using errcode = '22023';
  end if;

  insert into public.shop_withdrawals (order_id, user_id, reason, bank_account, contact_email)
  values (p_order_id, v_uid, nullif(btrim(p_reason), ''), nullif(btrim(p_bank_account), ''), v_order.contact_email)
  returning id into v_withdrawal_id;

  insert into public.shop_withdrawal_items (withdrawal_id, order_item_id, quantity)
  select v_withdrawal_id, oi.id, coalesce((i ->> 'quantity')::integer, oi.quantity)
  from jsonb_array_elements(p_items) i
  join public.shop_order_items oi on oi.id = (i ->> 'order_item_id')::bigint;

  select to_jsonb(w) || jsonb_build_object(
    'order_number', v_order.order_number,
    'items', (
      select jsonb_agg(jsonb_build_object(
        'order_item_id', oi.id, 'product_name', oi.product_name, 'color_label', oi.color_label,
        'size', oi.size, 'quantity', wi.quantity
      ))
      from public.shop_withdrawal_items wi join public.shop_order_items oi on oi.id = wi.order_item_id
      where wi.withdrawal_id = w.id
    )
  ) into v_result
  from public.shop_withdrawals w where w.id = v_withdrawal_id;

  perform private.enqueue_email('withdrawal_received', v_order.contact_email, v_uid, v_result);
  return v_result;
end
$$;

revoke execute on function private.submit_withdrawal(bigint, jsonb, text, text) from public, anon;
grant execute on function private.submit_withdrawal(bigint, jsonb, text, text) to authenticated;

create or replace function public.submit_withdrawal(
  p_order_id bigint,
  p_items jsonb,
  p_bank_account text default null,
  p_reason text default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.submit_withdrawal(p_order_id, p_items, p_bank_account, p_reason)
$$;

comment on function public.submit_withdrawal(bigint, jsonb, text, text) is
  'Online withdrawal within 14 days of delivery. p_items: [{order_item_id, quantity?}]. A confirmation is queued for e-mail.';

create or replace function private.submit_complaint(
  p_order_item_id bigint,
  p_description text,
  p_requested_resolution public.shop_complaint_resolution,
  p_custom_request text,
  p_contact_email text,
  p_photo_paths text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.shop_orders;
  v_item public.shop_order_items;
  v_email text;
  v_result jsonb;
begin
  select oi.* into v_item
  from public.shop_order_items oi join public.shop_orders o on o.id = oi.order_id
  where oi.id = p_order_item_id and o.user_id = v_uid;
  if not found then
    raise exception 'Order item not found' using errcode = 'P0002';
  end if;
  select * into v_order from public.shop_orders where id = v_item.order_id;

  if coalesce(v_order.delivered_at, v_order.placed_at) < now() - interval '24 months' then
    raise exception 'The 24-month complaint period has ended' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(coalesce(p_photo_paths, '{}')) path where path not like v_uid::text || '/%') then
    raise exception 'Photos must be uploaded to your own folder' using errcode = '42501';
  end if;

  v_email := lower(btrim(coalesce(nullif(p_contact_email, ''), v_order.contact_email)));
  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Invalid e-mail' using errcode = '22023';
  end if;

  insert into public.shop_complaints (
    complaint_number, order_id, order_item_id, user_id, description, requested_resolution, custom_request, contact_email, photo_paths
  ) values (
    'RK-' || to_char(now() at time zone 'Europe/Prague', 'YYYY') || '-' || lpad(nextval('private.shop_complaint_number_seq')::text, 4, '0'),
    v_order.id, v_item.id, v_uid, btrim(p_description), p_requested_resolution,
    nullif(btrim(p_custom_request), ''), v_email, coalesce(p_photo_paths, '{}')
  )
  returning to_jsonb(shop_complaints.*) || jsonb_build_object(
    'order_number', v_order.order_number, 'product_name', v_item.product_name,
    'color_label', v_item.color_label, 'size', v_item.size
  ) into v_result;

  perform private.enqueue_email('complaint_received', v_email, v_uid, v_result);
  return v_result;
end
$$;

revoke execute on function private.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[]) from public, anon;
grant execute on function private.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[]) to authenticated;

create or replace function public.submit_complaint(
  p_order_item_id bigint,
  p_description text,
  p_requested_resolution public.shop_complaint_resolution,
  p_custom_request text default null,
  p_contact_email text default null,
  p_photo_paths text[] default '{}'
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.submit_complaint(p_order_item_id, p_description, p_requested_resolution, p_custom_request, p_contact_email, p_photo_paths)
$$;

comment on function public.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[]) is
  'Files a complaint for an ordered item (24 months). Photos go to storage bucket complaint-photos under <user id>/. Confirmation is queued for e-mail.';

do $$
declare
  v_signature text;
begin
  foreach v_signature in array array[
    'public.get_cart(text, text)',
    'public.place_order(jsonb, text, text, text, boolean)',
    'public.get_order(bigint)',
    'public.submit_withdrawal(bigint, jsonb, text, text)',
    'public.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[])'
  ] loop
    execute format('revoke execute on function %s from public, anon', v_signature);
    execute format('grant execute on function %s to authenticated', v_signature);
  end loop;
end
$$;
