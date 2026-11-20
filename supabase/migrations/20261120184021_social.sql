-- Gym Decoded – friends (search, QR / invite link, requests) and per-user sharing of weight, energy, macros and streak.

create type public.friend_request_status as enum ('pending', 'accepted', 'declined', 'cancelled');

create table public.friend_requests (
  id bigint generated always as identity primary key,
  requester_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status public.friend_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint friend_requests_not_self check (requester_id <> addressee_id)
);

comment on table public.friend_requests is 'Friend requests; an accepted request is the friendship. Deleting an accepted row removes the friend.';

create unique index friend_requests_active_pair_idx on public.friend_requests
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
  where status in ('pending', 'accepted');
create index friend_requests_requester_idx on public.friend_requests (requester_id, status);
create index friend_requests_addressee_idx on public.friend_requests (addressee_id, status);

create or replace function private.friend_requests_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is not null and new.status is distinct from old.status then
    if old.status <> 'pending' then
      raise exception 'Request is already %', old.status using errcode = '22023';
    end if;
    if new.status in ('accepted', 'declined') and v_uid <> old.addressee_id then
      raise exception 'Only the recipient can answer a request' using errcode = '42501';
    end if;
    if new.status = 'cancelled' and v_uid <> old.requester_id then
      raise exception 'Only the sender can cancel a request' using errcode = '42501';
    end if;
    if new.status = 'pending' then
      raise exception 'Invalid status change' using errcode = '22023';
    end if;
  end if;
  if new.status is distinct from old.status then
    new.responded_at := now();
  end if;
  return new;
end
$$;

create trigger friend_requests_before_update before update on public.friend_requests
  for each row execute function private.friend_requests_before_update();

alter table public.friend_requests enable row level security;

create policy "Participants can read their requests" on public.friend_requests
  for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
create policy "Users can send requests" on public.friend_requests
  for insert to authenticated
  with check ((select auth.uid()) = requester_id and status = 'pending');
create policy "Participants can answer or cancel requests" on public.friend_requests
  for update to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id))
  with check ((select auth.uid()) in (requester_id, addressee_id));
create policy "Participants can remove requests and friendships" on public.friend_requests
  for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

revoke all on public.friend_requests from anon, authenticated;
grant select, delete on public.friend_requests to authenticated;
grant insert (addressee_id) on public.friend_requests to authenticated;
grant update (status) on public.friend_requests to authenticated;

create or replace function private.are_friends(p_a uuid, p_b uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.friend_requests r
    where r.status = 'accepted'
      and least(r.requester_id, r.addressee_id) = least(p_a, p_b)
      and greatest(r.requester_id, r.addressee_id) = greatest(p_a, p_b)
  )
$$;

grant execute on function private.are_friends(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Sharing settings ("Moje sdílení") – private by default
-- ---------------------------------------------------------------------------

create table public.sharing_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  share_weight boolean not null default false,
  share_energy boolean not null default false,
  share_macros boolean not null default false,
  share_streak boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger sharing_settings_set_updated_at before update on public.sharing_settings
  for each row execute function private.set_updated_at();

alter table public.sharing_settings enable row level security;

create policy "Owner can read sharing settings" on public.sharing_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can update sharing settings" on public.sharing_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.sharing_settings from anon, authenticated;
grant select on public.sharing_settings to authenticated;
grant update (share_weight, share_energy, share_macros, share_streak) on public.sharing_settings to authenticated;

create or replace function private.create_sharing_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sharing_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end
$$;

revoke execute on function private.create_sharing_settings() from public, anon, authenticated;

create trigger profiles_create_sharing_settings after insert on public.profiles
  for each row execute function private.create_sharing_settings();

insert into public.sharing_settings (user_id) select id from public.profiles on conflict do nothing;

-- What a friend (or the owner, for the preview) is allowed to see. Reads other users' rows, so it is
-- SECURITY DEFINER in the unexposed schema and checks the friendship itself.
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
  v_today date;
  v_result jsonb;
  v_weight jsonb;
  v_day jsonb;
  v_target public.nutrition_targets;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if v_uid <> p_owner and not private.are_friends(v_uid, p_owner) then
    return null;
  end if;

  select * into v_profile from public.profiles where id = p_owner;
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
    select * into v_target from public.nutrition_targets t
    where t.user_id = p_owner and t.effective_from <= v_today
    order by t.effective_from desc limit 1;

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
    v_result := v_result || jsonb_build_object('streak', jsonb_build_object(
      'current', case when v_profile.last_active_on >= v_today - 1 then v_profile.current_streak else 0 end,
      'longest', v_profile.longest_streak
    ));
  end if;

  return v_result;
end
$$;

revoke execute on function private.shared_snapshot(uuid) from public, anon;
grant execute on function private.shared_snapshot(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Friend RPCs
-- ---------------------------------------------------------------------------

create or replace function private.relationship(p_other uuid)
returns table (relationship text, request_id bigint)
language sql
stable
set search_path = ''
as $$
  select
    case
      when p_other = auth.uid() then 'self'
      when r.status = 'accepted' then 'friend'
      when r.status = 'pending' and r.requester_id = auth.uid() then 'request_sent'
      when r.status = 'pending' then 'request_received'
      else 'none'
    end,
    r.id
  from (select 1) as one
  left join lateral (
    select fr.* from public.friend_requests fr
    where fr.status in ('pending', 'accepted')
      and least(fr.requester_id, fr.addressee_id) = least(auth.uid(), p_other)
      and greatest(fr.requester_id, fr.addressee_id) = greatest(auth.uid(), p_other)
    limit 1
  ) r on true
$$;

grant execute on function private.relationship(uuid) to authenticated;

create or replace function public.search_profiles(p_query text, p_limit integer default 20)
returns table (
  id uuid, username text, display_name text, avatar_url text, relationship text, request_id bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, rel.relationship, rel.request_id
  from public.profiles p
  cross join lateral private.relationship(p.id) rel
  where char_length(btrim(coalesce(p_query, ''))) >= 2
    and p.id <> (select auth.uid())
    and private.normalize_search(p.username || ' ' || p.display_name)
        like '%' || replace(replace(private.normalize_search(btrim(p_query)), '%', '\%'), '_', '\_') || '%'
  order by (p.username = lower(btrim(p_query))) desc,
           extensions.word_similarity(private.normalize_search(btrim(p_query)), private.normalize_search(p.username || ' ' || p.display_name)) desc,
           p.username
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create or replace function public.get_profile_by_invite_code(p_invite_code text)
returns table (
  id uuid, username text, display_name text, avatar_url text, relationship text, request_id bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, rel.relationship, rel.request_id
  from public.profiles p
  cross join lateral private.relationship(p.id) rel
  where p.invite_code = upper(btrim(p_invite_code))
$$;

comment on function public.get_profile_by_invite_code(text) is 'Profile preview for a scanned QR code or opened invite link (https://…/invite/<code>).';

create or replace function public.send_friend_request(p_user_id uuid)
returns public.friend_requests
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.friend_requests;
begin
  if p_user_id = v_uid then
    raise exception 'You cannot add yourself' using errcode = '22023';
  end if;

  select * into v_row from public.friend_requests r
  where r.status in ('pending', 'accepted')
    and least(r.requester_id, r.addressee_id) = least(v_uid, p_user_id)
    and greatest(r.requester_id, r.addressee_id) = greatest(v_uid, p_user_id);

  if found then
    if v_row.status = 'pending' and v_row.addressee_id = v_uid then
      update public.friend_requests set status = 'accepted' where id = v_row.id returning * into v_row;
    end if;
    return v_row;
  end if;

  insert into public.friend_requests (addressee_id) values (p_user_id) returning * into v_row;
  return v_row;
end
$$;

comment on function public.send_friend_request(uuid) is 'Sends a request; if the other user already asked, accepts theirs instead. Returns the existing row when already pending / friends.';

create or replace function public.send_friend_request_by_invite_code(p_invite_code text)
returns public.friend_requests
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  select id into v_user_id from public.profiles where invite_code = upper(btrim(p_invite_code));
  if v_user_id is null then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;
  return public.send_friend_request(v_user_id);
end
$$;

create or replace function public.respond_friend_request(p_request_id bigint, p_accept boolean)
returns public.friend_requests
language sql
security invoker
set search_path = ''
as $$
  update public.friend_requests
     set status = case when p_accept then 'accepted' else 'declined' end::public.friend_request_status
   where id = p_request_id and addressee_id = (select auth.uid()) and status = 'pending'
  returning *
$$;

create or replace function public.cancel_friend_request(p_request_id bigint)
returns public.friend_requests
language sql
security invoker
set search_path = ''
as $$
  update public.friend_requests
     set status = 'cancelled'
   where id = p_request_id and requester_id = (select auth.uid()) and status = 'pending'
  returning *
$$;

create or replace function public.remove_friend(p_user_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.friend_requests r
  where r.status = 'accepted'
    and least(r.requester_id, r.addressee_id) = least((select auth.uid()), p_user_id)
    and greatest(r.requester_id, r.addressee_id) = greatest((select auth.uid()), p_user_id);
  return found;
end
$$;

create or replace function public.get_friend_requests()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'received', coalesce((
      select jsonb_agg(jsonb_build_object(
        'request_id', r.id, 'created_at', r.created_at, 'user_id', p.id,
        'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url
      ) order by r.created_at desc)
      from public.friend_requests r join public.profiles p on p.id = r.requester_id
      where r.addressee_id = (select auth.uid()) and r.status = 'pending'
    ), '[]'::jsonb),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object(
        'request_id', r.id, 'created_at', r.created_at, 'user_id', p.id,
        'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url
      ) order by r.created_at desc)
      from public.friend_requests r join public.profiles p on p.id = r.addressee_id
      where r.requester_id = (select auth.uid()) and r.status = 'pending'
    ), '[]'::jsonb)
  )
$$;

create or replace function public.get_friends()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    private.shared_snapshot(f.friend_id) || jsonb_build_object('friends_since', f.since)
    order by f.since desc
  ), '[]'::jsonb)
  from (
    select case when r.requester_id = (select auth.uid()) then r.addressee_id else r.requester_id end as friend_id,
           coalesce(r.responded_at, r.created_at) as since
    from public.friend_requests r
    where r.status = 'accepted' and (select auth.uid()) in (r.requester_id, r.addressee_id)
  ) f
$$;

comment on function public.get_friends() is 'Confirmed friends with only the data each friend chose to share.';

create or replace function public.get_friend_snapshot(p_user_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.shared_snapshot(p_user_id)
$$;

create or replace function public.preview_my_sharing()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.shared_snapshot((select auth.uid()))
$$;

comment on function public.preview_my_sharing() is 'Exactly what confirmed friends currently see about me.';

do $$
declare
  v_signature text;
begin
  foreach v_signature in array array[
    'public.search_profiles(text, integer)',
    'public.get_profile_by_invite_code(text)',
    'public.send_friend_request(uuid)',
    'public.send_friend_request_by_invite_code(text)',
    'public.respond_friend_request(bigint, boolean)',
    'public.cancel_friend_request(bigint)',
    'public.remove_friend(uuid)',
    'public.get_friend_requests()',
    'public.get_friends()',
    'public.get_friend_snapshot(uuid)',
    'public.preview_my_sharing()'
  ] loop
    execute format('revoke execute on function %s from public, anon', v_signature);
    execute format('grant execute on function %s to authenticated', v_signature);
  end loop;
end
$$;
