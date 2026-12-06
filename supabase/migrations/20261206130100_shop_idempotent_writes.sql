-- Shop writes that a retry or a second tab must not duplicate:
-- the cart increment is one statement, and withdrawals and complaints carry a client request id like orders.

create or replace function private.lock_client_request(p_client_request_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Serializes concurrent retries of one request until the first one commits, so they find its row.
  if p_client_request_id is not null then
    perform pg_advisory_xact_lock(hashtextextended((select auth.uid())::text || p_client_request_id::text, 0));
  end if;
end
$$;

comment on function private.lock_client_request(uuid) is
  'Transaction lock on (caller, client request id); call it before looking up the row of an idempotent write.';

revoke execute on function private.lock_client_request(uuid) from public, anon;
grant execute on function private.lock_client_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Cart
-- ---------------------------------------------------------------------------

create or replace function public.add_to_cart(p_variant_id bigint)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.shop_cart_items (variant_id, quantity)
  values (p_variant_id, 1)
  on conflict (user_id, variant_id) do update set quantity = public.shop_cart_items.quantity + 1
$$;

comment on function public.add_to_cart(bigint) is
  'Adds one piece of a variant to the cart; adding it again raises the quantity (max 10, shop_cart_items_quantity).';

revoke execute on function public.add_to_cart(bigint) from public, anon;
grant execute on function public.add_to_cart(bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- Orders: a retry sent while the first request still runs waits for it and returns its order
-- ---------------------------------------------------------------------------

create or replace function public.place_order(
  p_contact jsonb,
  p_shipping_method text default 'address',
  p_payment_method text default 'cod',
  p_note text default null,
  p_save_address boolean default false,
  p_client_request_id uuid default null,
  p_expected_total_czk integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.lock_client_request(p_client_request_id);
  return private.place_order(p_contact, p_shipping_method, p_payment_method, p_note, p_save_address,
                             p_client_request_id, p_expected_total_czk);
end
$$;

-- ---------------------------------------------------------------------------
-- Withdrawals and complaints
-- ---------------------------------------------------------------------------

alter table public.shop_withdrawals add column client_request_id uuid;
create unique index shop_withdrawals_client_request_idx
  on public.shop_withdrawals (user_id, client_request_id) where client_request_id is not null;

alter table public.shop_complaints add column client_request_id uuid;
create unique index shop_complaints_client_request_idx
  on public.shop_complaints (user_id, client_request_id) where client_request_id is not null;

drop function public.submit_withdrawal(bigint, jsonb, text, text);
drop function private.submit_withdrawal(bigint, jsonb, text, text);
drop function public.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[]);
drop function private.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[]);

create or replace function private.shop_withdrawal_payload(p_withdrawal_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(w) || jsonb_build_object(
    'order_number', o.order_number,
    'items', (
      select jsonb_agg(jsonb_build_object(
        'order_item_id', oi.id, 'product_name', oi.product_name, 'color_label', oi.color_label,
        'size', oi.size, 'quantity', wi.quantity
      ))
      from public.shop_withdrawal_items wi join public.shop_order_items oi on oi.id = wi.order_item_id
      where wi.withdrawal_id = w.id
    )
  )
  from public.shop_withdrawals w
  join public.shop_orders o on o.id = w.order_id
  where w.id = p_withdrawal_id
$$;

revoke execute on function private.shop_withdrawal_payload(bigint) from public, anon, authenticated;

create or replace function private.submit_withdrawal(
  p_order_id bigint,
  p_items jsonb,
  p_bank_account text,
  p_reason text,
  p_client_request_id uuid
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
  if p_client_request_id is not null then
    select id into v_withdrawal_id from public.shop_withdrawals where user_id = v_uid and client_request_id = p_client_request_id;
    if found then
      return private.shop_withdrawal_payload(v_withdrawal_id);
    end if;
  end if;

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

  insert into public.shop_withdrawals (order_id, user_id, reason, bank_account, contact_email, client_request_id)
  values (p_order_id, v_uid, nullif(btrim(p_reason), ''), nullif(btrim(p_bank_account), ''), v_order.contact_email, p_client_request_id)
  returning id into v_withdrawal_id;

  insert into public.shop_withdrawal_items (withdrawal_id, order_item_id, quantity)
  select v_withdrawal_id, oi.id, coalesce((i ->> 'quantity')::integer, oi.quantity)
  from jsonb_array_elements(p_items) i
  join public.shop_order_items oi on oi.id = (i ->> 'order_item_id')::bigint;

  v_result := private.shop_withdrawal_payload(v_withdrawal_id);
  perform private.enqueue_email('withdrawal_received', v_order.contact_email, v_uid, v_result);
  return v_result;
end
$$;

revoke execute on function private.submit_withdrawal(bigint, jsonb, text, text, uuid) from public, anon;
grant execute on function private.submit_withdrawal(bigint, jsonb, text, text, uuid) to authenticated;

create or replace function public.submit_withdrawal(
  p_order_id bigint,
  p_items jsonb,
  p_bank_account text default null,
  p_reason text default null,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.lock_client_request(p_client_request_id);
  return private.submit_withdrawal(p_order_id, p_items, p_bank_account, p_reason, p_client_request_id);
end
$$;

comment on function public.submit_withdrawal(bigint, jsonb, text, text, uuid) is
  'Online withdrawal within 14 days of delivery. p_items: [{order_item_id, quantity?}]. A confirmation is queued for e-mail; '
  'a retry with the same p_client_request_id returns the first withdrawal.';

revoke execute on function public.submit_withdrawal(bigint, jsonb, text, text, uuid) from public, anon;
grant execute on function public.submit_withdrawal(bigint, jsonb, text, text, uuid) to authenticated;

create or replace function private.shop_complaint_payload(p_complaint_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(c) || jsonb_build_object(
    'order_number', o.order_number, 'product_name', oi.product_name,
    'color_label', oi.color_label, 'size', oi.size
  )
  from public.shop_complaints c
  join public.shop_orders o on o.id = c.order_id
  join public.shop_order_items oi on oi.id = c.order_item_id
  where c.id = p_complaint_id
$$;

revoke execute on function private.shop_complaint_payload(bigint) from public, anon, authenticated;

create or replace function private.submit_complaint(
  p_order_item_id bigint,
  p_description text,
  p_requested_resolution public.shop_complaint_resolution,
  p_custom_request text,
  p_contact_email text,
  p_photo_paths text[],
  p_client_request_id uuid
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
  v_complaint_id bigint;
  v_result jsonb;
begin
  if p_client_request_id is not null then
    select id into v_complaint_id from public.shop_complaints where user_id = v_uid and client_request_id = p_client_request_id;
    if found then
      return private.shop_complaint_payload(v_complaint_id);
    end if;
  end if;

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
    complaint_number, order_id, order_item_id, user_id, description, requested_resolution, custom_request, contact_email,
    photo_paths, client_request_id
  ) values (
    'RK-' || to_char(now() at time zone 'Europe/Prague', 'YYYY') || '-' || lpad(nextval('private.shop_complaint_number_seq')::text, 4, '0'),
    v_order.id, v_item.id, v_uid, btrim(p_description), p_requested_resolution,
    nullif(btrim(p_custom_request), ''), v_email, coalesce(p_photo_paths, '{}'), p_client_request_id
  )
  returning id into v_complaint_id;

  v_result := private.shop_complaint_payload(v_complaint_id);
  perform private.enqueue_email('complaint_received', v_email, v_uid, v_result);
  return v_result;
end
$$;

revoke execute on function private.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[], uuid) from public, anon;
grant execute on function private.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[], uuid) to authenticated;

create or replace function public.submit_complaint(
  p_order_item_id bigint,
  p_description text,
  p_requested_resolution public.shop_complaint_resolution,
  p_custom_request text default null,
  p_contact_email text default null,
  p_photo_paths text[] default '{}',
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.lock_client_request(p_client_request_id);
  return private.submit_complaint(p_order_item_id, p_description, p_requested_resolution, p_custom_request,
                                  p_contact_email, p_photo_paths, p_client_request_id);
end
$$;

comment on function public.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[], uuid) is
  'Files a complaint for an ordered item (24 months). Photos go to storage bucket complaint-photos under <user id>/. '
  'Confirmation is queued for e-mail; a retry with the same p_client_request_id returns the first complaint.';

revoke execute on function public.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[], uuid) from public, anon;
grant execute on function public.submit_complaint(bigint, text, public.shop_complaint_resolution, text, text, text[], uuid) to authenticated;
