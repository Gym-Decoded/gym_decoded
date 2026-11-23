-- Extend the existing account cascade to rows holding copies of personal data.
alter table private.email_outbox
  drop constraint email_outbox_user_id_fkey,
  add constraint email_outbox_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;

alter table public.shop_orders
  drop constraint shop_orders_user_id_fkey,
  add constraint shop_orders_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;

alter table public.shop_withdrawals
  drop constraint shop_withdrawals_user_id_fkey,
  add constraint shop_withdrawals_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;

alter table public.shop_complaints
  drop constraint shop_complaints_user_id_fkey,
  add constraint shop_complaints_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;

comment on table public.shop_orders is 'Order snapshots and their dependent records are deleted with the customer account.';

create function private.clear_friend_referral()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.referral_code := null;
  return new;
end
$$;

revoke execute on function private.clear_friend_referral() from public, anon, authenticated;

create trigger clear_friend_referral
  before update of referred_by on public.profile_details
  for each row when (old.referred_by is not null and new.referred_by is null)
  execute function private.clear_friend_referral();

-- Include legacy files owned by the caller even if they live outside the app's user folders.
alter policy "Users manage files in their own folder: select" on storage.objects
  using (
    owner_id = (select auth.uid())::text or owner = (select auth.uid())
    or (bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
      and (storage.foldername(name))[1] = (select auth.uid())::text)
  );

alter policy "Users manage files in their own folder: delete" on storage.objects
  using (
    owner_id = (select auth.uid())::text or owner = (select auth.uid())
    or (bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
      and (storage.foldername(name))[1] = (select auth.uid())::text)
  );

-- Serialize user uploads with the account delete, including requests using an unexpired old JWT.
create function private.lock_my_storage_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from auth.users where id = (select auth.uid()) for key share;
  return found;
end
$$;

revoke execute on function private.lock_my_storage_account() from public, anon;
grant execute on function private.lock_my_storage_account() to authenticated;

create policy "Storage uploads require an active account" on storage.objects
  as restrictive for insert to authenticated
  with check ((select private.lock_my_storage_account()));

create policy "Storage updates require an active account" on storage.objects
  as restrictive for update to authenticated
  with check ((select private.lock_my_storage_account()));

-- Read exact names, including nested files. Storage API removes both metadata and the actual files.
create function public.get_my_account_files()
returns table (bucket_id text, name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.bucket_id, o.name from storage.objects o
  where o.owner_id = (select auth.uid())::text or o.owner = (select auth.uid())
    or (o.bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
      and (storage.foldername(o.name))[1] = (select auth.uid())::text)
  order by o.bucket_id, o.name
  limit 100
$$;

revoke execute on function public.get_my_account_files() from public, anon;
grant execute on function public.get_my_account_files() to authenticated;

create or replace function private.delete_my_account(p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_session_id uuid := (auth.jwt() ->> 'session_id')::uuid;
  v_last_auth bigint;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'SMAZAT' then
    raise exception 'Confirmation text does not match' using errcode = '22023';
  end if;

  select max((a ->> 'timestamp')::bigint) into v_last_auth
  from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a;
  if v_last_auth is null or v_last_auth < extract(epoch from now())::bigint - 600 then
    raise exception 'Recent sign-in required' using errcode = '42501', hint = 'reauthenticate';
  end if;

  perform 1 from auth.users where id = v_uid for update;
  if not found or not exists (select 1 from auth.sessions where id = v_session_id and user_id = v_uid) then
    raise exception 'Active sign-in required' using errcode = '42501', hint = 'reauthenticate';
  end if;

  if exists (select 1 from public.get_my_account_files()) then
    raise exception 'Stored files must be removed first' using errcode = '55000', hint = 'storage_not_empty';
  end if;

  delete from auth.users where id = v_uid;
  return jsonb_build_object('deleted', true, 'user_id', v_uid);
end
$$;

comment on function public.delete_my_account(text) is 'Permanently deletes the signed-in account and its data. Requires confirmation, a recent active session and removal of its Storage files first.';
