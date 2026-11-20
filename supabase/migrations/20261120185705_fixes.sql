-- Gym Decoded – fixes found by the end-to-end test run.

-- log_custom_meal: enum-typed default source; only catalogue items are stored in "Moje jídla".
create or replace function public.log_custom_meal(
  p_name text,
  p_meal public.meal_type,
  p_items jsonb,
  p_days date[] default null,
  p_save boolean default false,
  p_saved_meal_id bigint default null,
  p_source public.log_source default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_saved_meal_id bigint := p_saved_meal_id;
  v_source public.log_source := coalesce(
    p_source,
    case when p_saved_meal_id is null then 'custom_meal' else 'saved_meal' end::public.log_source
  );
  v_day date;
  v_group_id bigint;
  v_group_ids bigint[] := '{}';
begin
  perform private.require_uid();
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'p_items must be a non-empty JSON array' using errcode = '22023';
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
    insert into public.food_log_groups (logged_on, meal, name, saved_meal_id, source)
    values (v_day, p_meal, p_name, v_saved_meal_id, v_source)
    returning id into v_group_id;

    insert into public.food_log_entries (
      logged_on, meal, group_id, food_id, portion_id, quantity, servings, name, base_unit, nutrients, source
    )
    select
      v_day, p_meal, v_group_id,
      (i ->> 'food_id')::bigint,
      (i ->> 'portion_id')::bigint,
      coalesce((i ->> 'quantity')::numeric, 100),
      coalesce((i ->> 'servings')::numeric, 1),
      i ->> 'name',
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

-- Advisor: covering index for the composite FK to workout_session_exercises.
create index if not exists workout_sets_session_exercise_user_idx on public.workout_sets (session_exercise_id, user_id);

-- Advisor: public buckets serve object URLs without a policy; a broad SELECT policy would allow listing every
-- avatar. Owners still need SELECT on their own folder for upserts.
drop policy if exists "Avatar images are publicly readable" on storage.objects;
drop policy if exists "Users manage files in their own folder: select" on storage.objects;
create policy "Users manage files in their own folder: select" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Advisor: one permissive SELECT policy per role; admin write access is split per command.
drop policy if exists "Admins manage legal documents" on public.legal_documents;
create policy "Admins insert legal documents" on public.legal_documents
  for insert to authenticated with check ((select private.is_admin()));
create policy "Admins update legal documents" on public.legal_documents
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete legal documents" on public.legal_documents
  for delete to authenticated using ((select private.is_admin()));

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'shop_settings', 'shop_shipping_methods', 'shop_payment_methods', 'shop_colors', 'shop_collections',
    'shop_products', 'shop_product_collections', 'shop_product_colors', 'shop_product_variants'
  ] loop
    execute format('drop policy if exists "Admins manage the catalogue" on public.%I', v_table);
    execute format('create policy "Admins insert into the catalogue" on public.%I for insert to authenticated with check ((select private.is_admin()))', v_table);
    execute format('create policy "Admins update the catalogue" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', v_table);
    execute format('create policy "Admins delete from the catalogue" on public.%I for delete to authenticated using ((select private.is_admin()))', v_table);
  end loop;
end
$$;

-- Staging table of the food import script (recreated on every import run).
drop table if exists food_import.portion_src;
