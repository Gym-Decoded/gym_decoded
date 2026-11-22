-- Usernames (@handle) are 3-7 characters (workout names stay longer; they are validated in the app).
-- private.unique_username() derives a free handle from a seed (sign-up metadata, e-mail local part or an
-- existing longer handle): first 7 allowed characters, or 3 characters + 4 random digits when taken.

create or replace function private.unique_username(p_seed text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_attempts int := 0;
begin
  v_base := left(regexp_replace(private.normalize_search(coalesce(p_seed, '')), '[^a-z0-9_.]', '', 'g'), 7);
  if char_length(v_base) < 3 then
    v_base := left('user' || v_base, 7);
  end if;

  v_candidate := v_base;
  while exists (select 1 from public.profiles where username = v_candidate) loop
    v_attempts := v_attempts + 1;
    if v_attempts <= 20 then
      v_candidate := left(v_base, 3) || lpad(floor(random() * 10000)::int::text, 4, '0');
    else
      v_candidate := 'u' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
    end if;
  end loop;
  return v_candidate;
end
$$;

revoke execute on function private.unique_username(text) from public, anon, authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_seed text := coalesce(nullif(v_meta ->> 'username', ''), split_part(coalesce(new.email, ''), '@', 1));
  v_attempts int := 0;
begin
  -- Short handles collide easily when two sign-ups race for the same free name; retry with a fresh one.
  loop
    begin
      insert into public.profiles (id, username, display_name, avatar_url)
      values (
        new.id,
        private.unique_username(v_seed),
        left(coalesce(nullif(v_meta ->> 'display_name', ''), nullif(v_meta ->> 'full_name', ''), nullif(v_meta ->> 'name', ''), ''), 60),
        nullif(v_meta ->> 'avatar_url', '')
      );
      exit;
    exception when unique_violation then
      v_attempts := v_attempts + 1;
      if v_attempts >= 5 then
        raise;
      end if;
    end;
  end loop;

  insert into public.profile_details (user_id) values (new.id);
  return new;
end
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

-- Shorten existing handles before tightening the constraint.
do $$
declare
  r record;
begin
  for r in select id, username from public.profiles where char_length(username) > 7 order by id loop
    update public.profiles set username = private.unique_username(r.username) where id = r.id;
  end loop;
end
$$;

alter table public.profiles drop constraint profiles_username_format;
alter table public.profiles add constraint profiles_username_format check (username ~ '^[a-z0-9_.]{3,7}$');