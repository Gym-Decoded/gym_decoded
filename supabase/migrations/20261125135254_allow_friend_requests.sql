alter table public.profile_details
  add column allow_friend_requests boolean not null default true;

grant update (allow_friend_requests) on public.profile_details to authenticated;

-- A trigger covers both RPCs and direct inserts used by the QR scanner.
-- Only the trigger can read another user's private preference.
create function private.check_friend_request_preference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is not null and v_uid is distinct from new.requester_id then
    raise exception 'Cannot send a friend request for another user' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.profile_details
    where user_id = new.addressee_id and not allow_friend_requests
  ) then
    raise exception 'Recipient is not accepting friend requests'
      using errcode = '42501', hint = 'friend_requests_disabled';
  end if;

  return new;
end
$$;

revoke all on function private.check_friend_request_preference() from public, anon, authenticated;

create trigger friend_requests_check_preference
  before insert on public.friend_requests
  for each row execute function private.check_friend_request_preference();
