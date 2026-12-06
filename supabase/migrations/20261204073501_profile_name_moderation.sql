create table private.profile_name_changes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  changed_at timestamptz not null
);

alter table private.profile_name_changes enable row level security;
revoke all on private.profile_name_changes from public, anon, authenticated;

create function private.profile_name_is_blocked(p_name text, p_is_handle boolean)
returns boolean
language sql
stable
set search_path = ''
as $$
  with normalized as (
    select private.normalize_search(normalize(p_name, NFKC)) as name
  ), spellings as (
    select name from normalized
    union all
    select translate(name, '@$013457', 'asoieast') from normalized
  ), patterns as (
    select
      '(admin(istrator)?|spravce|staff|moderator|mod|support|podpora|official|oficialni)' as role_name,
      '(debil|fuck(er|ing)?|hajzl|hovno|kokot|kunda|kurv(a|y|o)?|mrd(ka|at)|nazi|negr|nigger|pic(a|o)|shit|zmrd)' as profanity
  )
  select coalesce(p_name ~ '[[:cntrl:]]' or p_name ~ U&'[\202A-\202E\2066-\2069]', false)
    or exists (
      select 1
      from spellings
      cross join patterns
      cross join lateral (select regexp_replace(name, '[^[:alnum:]]', '', 'g') as compact) as folded
      where name ~ ('(^|[^[:alnum:]])(' || role_name || '|' || profanity || ')[0-9]*($|[^[:alnum:]])')
        or compact ~ ('^(' || role_name || '|' || profanity || ')[0-9]*$')
        or compact ~ '^(gymdecoded|gymdeco$)'
        or (p_is_handle and compact ~ '(admin|podpora|support|fuck|nigger|zmrd)')
    );
$$;

revoke execute on function private.profile_name_is_blocked(text, boolean) from public, anon, authenticated;

create function private.moderate_profile_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Auth derives these values from user metadata and the e-mail address. Keep signup usable.
    if private.profile_name_is_blocked(new.username, true) then
      new.username := private.unique_username('u' || left(md5(new.id::text), 6));
    end if;
    if private.profile_name_is_blocked(new.display_name, false) then
      new.display_name := '';
    end if;
    return new;
  end if;

  if new.username is not distinct from old.username
    and new.display_name is not distinct from old.display_name then
    return new;
  end if;

  if new.username is distinct from old.username and private.profile_name_is_blocked(new.username, true) then
    raise exception using errcode = '22023', message = 'Username is blocked', hint = 'username_blocked';
  end if;
  if new.display_name is distinct from old.display_name and private.profile_name_is_blocked(new.display_name, false) then
    raise exception using errcode = '22023', message = 'Display name is blocked', hint = 'display_name_blocked';
  end if;

  -- The upsert is atomic and rolls back if the profile update fails.
  insert into private.profile_name_changes as prior (user_id, changed_at)
  values (new.id, statement_timestamp())
  on conflict (user_id) do update set changed_at = excluded.changed_at
  where prior.changed_at <= excluded.changed_at - interval '30 seconds';

  if not found then
    raise exception using errcode = 'PT429', message = 'Profile name changed too recently', hint = 'profile_name_rate_limit';
  end if;
  return new;
end;
$$;

revoke execute on function private.moderate_profile_names() from public, anon, authenticated;

create trigger moderate_profile_names
before insert or update of username, display_name on public.profiles
for each row execute function private.moderate_profile_names();
