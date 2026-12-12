create table private.workout_posts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  session_id bigint not null unique,
  workout_name text not null,
  performed_on date not null,
  stats jsonb not null,
  caption text not null check (char_length(caption) <= 500),
  photo bytea check (octet_length(photo) <= 225280),
  photo_mime text check (photo_mime in ('image/webp', 'image/jpeg')),
  published_at timestamptz not null default now(),
  foreign key (session_id, user_id)
    references public.workout_sessions (id, user_id) on delete cascade,
  check ((photo is null) = (photo_mime is null))
);

create index workout_posts_user_feed_idx on private.workout_posts (user_id, id desc);

-- A removed post still counts towards the day's quota.
create table private.workout_post_publications (
  user_id uuid not null references public.profiles (id) on delete cascade,
  published_at timestamptz not null default now()
);

create index workout_post_publications_user_time_idx
  on private.workout_post_publications (user_id, published_at);

alter table private.workout_posts enable row level security;
alter table private.workout_post_publications enable row level security;
revoke all on private.workout_posts, private.workout_post_publications from public, anon, authenticated;

create function private.workout_post_remaining(p_user uuid)
returns integer language sql stable set search_path = ''
as $$
  with settings as (
    select coalesce((select timezone from public.profile_details where user_id = p_user), 'Europe/Prague') as zone
  ), calendar as (
    select zone, (now() at time zone zone)::date as day from settings
  )
  select greatest(0, 2 - count(*))::integer
  from private.workout_post_publications p cross join calendar c
  where p.user_id = p_user
    and p.published_at >= (c.day::timestamp at time zone c.zone)
    and p.published_at < ((c.day + 1)::timestamp at time zone c.zone)
$$;

create function private.get_workout_post_status(p_session_id bigint)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'post_id', (select p.id from private.workout_posts p where p.session_id = p_session_id and p.user_id = me.id),
    'remaining', private.workout_post_remaining(me.id)
  )
  from (select private.require_uid() as id) me
$$;

create function private.publish_workout_post(p_session_id bigint, p_caption text, p_photo text)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_session public.workout_sessions;
  v_id bigint;
  v_stats jsonb;
  v_caption text := btrim(coalesce(p_caption, ''));
  v_photo bytea;
  v_mime text;
begin
  -- Serialize publication across devices and make a repeated request for the same session idempotent.
  perform pg_advisory_xact_lock(hashtextextended('workout_post:' || v_uid::text, 0));
  select * into v_session
    from public.workout_sessions s
    where s.id = p_session_id and s.user_id = v_uid and s.status = 'completed'
    for key share;
  if not found then
    raise exception 'Completed workout is unavailable' using errcode = 'P0002';
  end if;

  select id into v_id from private.workout_posts where session_id = p_session_id;
  if found then
    return v_id;
  end if;
  if private.workout_post_remaining(v_uid) = 0 then
    raise exception 'Daily workout post limit reached' using errcode = '22023', hint = 'workout_post_limit';
  end if;
  if char_length(v_caption) > 500 then
    raise exception 'Caption exceeds 500 characters' using errcode = '22023';
  end if;

  if p_photo is not null then
    if octet_length(p_photo) > 300376 then
      raise exception 'Workout photo is too large' using errcode = '22023', hint = 'workout_post_photo';
    end if;
    v_photo := decode(p_photo, 'base64');
    v_mime := case
      when substring(v_photo from 1 for 3) = decode('ffd8ff', 'hex') then 'image/jpeg'
      when substring(v_photo from 1 for 4) = convert_to('RIFF', 'UTF8')
        and substring(v_photo from 9 for 4) = convert_to('WEBP', 'UTF8') then 'image/webp'
    end;
    if v_mime is null or octet_length(v_photo) > 225280 then
      raise exception 'Invalid workout photo' using errcode = '22023', hint = 'workout_post_photo';
    end if;
  end if;

  with exercises as (
    select e.id from public.workout_session_exercises e
    where e.session_id = p_session_id and e.user_id = v_uid
  ), strength as (
    select count(*) as sets, coalesce(sum(s.load_kg * s.reps), 0) as volume_kg
    from exercises e join public.workout_sets s on s.session_exercise_id = e.id
  ), cardio as (
    select coalesce(sum(c.duration_seconds), 0) as seconds,
      sum(c.distance_km) as distance_km,
      sum(c.duration_seconds) filter (where c.distance_km > 0) as distance_seconds,
      sum(c.avg_heart_rate * c.duration_seconds)::numeric
        / nullif(sum(c.duration_seconds) filter (where c.avg_heart_rate is not null), 0) as avg_heart_rate,
      sum(c.energy_kcal) as energy_kcal
    from exercises e join public.workout_cardio_entries c on c.session_exercise_id = e.id
  )
  select jsonb_build_object(
    'duration_seconds', coalesce(v_session.duration_seconds, 0),
    'sets', strength.sets, 'volume_kg', strength.volume_kg,
    'cardio_seconds', cardio.seconds, 'distance_km', cardio.distance_km,
    'distance_seconds', coalesce(cardio.distance_seconds, 0),
    'avg_heart_rate', cardio.avg_heart_rate, 'cardio_energy_kcal', cardio.energy_kcal
  ) into v_stats
  from strength cross join cardio;

  insert into private.workout_posts (user_id, session_id, workout_name, performed_on, stats, caption, photo, photo_mime)
  values (v_uid, p_session_id, v_session.name, v_session.performed_on, v_stats, v_caption, v_photo, v_mime)
  returning id into v_id;
  insert into private.workout_post_publications (user_id) values (v_uid);
  return v_id;
end
$$;

create function private.get_workout_posts(p_author_id uuid, p_before_id bigint)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with me as (select private.require_uid() as id),
  authors as (
    select id from me
    union all
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end
    from me join public.friend_requests f on me.id in (f.requester_id, f.addressee_id)
    where f.status = 'accepted'
  ),
  posts as (
    select p.id, p.user_id, profile.username, profile.display_name, profile.avatar_url,
      p.workout_name, p.performed_on, p.stats, p.caption, p.photo_mime is not null as has_photo, p.published_at
    from authors a
    join private.workout_posts p on p.user_id = a.id
    join public.profiles profile on profile.id = a.id
    where (p_author_id is null or a.id = p_author_id)
      and (p_before_id is null or p.id < p_before_id)
    order by p.id desc
    limit 13
  )
  select coalesce(jsonb_agg(to_jsonb(posts) order by posts.id desc), '[]'::jsonb) from posts
$$;

create function private.get_workout_post_photo(p_post_id bigint)
returns text language sql stable security definer set search_path = ''
as $$
  select 'data:' || p.photo_mime || ';base64,' || replace(encode(p.photo, 'base64'), E'\n', '')
  from private.workout_posts p
  cross join (select private.require_uid() as id) me
  where p.id = p_post_id and (p.user_id = me.id or private.are_friends(me.id, p.user_id))
$$;

create function private.delete_workout_post(p_post_id bigint)
returns void language sql security definer set search_path = ''
as $$
  delete from private.workout_posts where id = p_post_id and user_id = private.require_uid()
$$;

create function private.export_workout_posts()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'session_id', p.session_id, 'workout_name', p.workout_name, 'performed_on', p.performed_on,
    'stats', p.stats, 'caption', p.caption, 'published_at', p.published_at,
    'photo_data', 'data:' || p.photo_mime || ';base64,' || replace(encode(p.photo, 'base64'), E'\n', '')
  ) order by p.id), '[]'::jsonb)
  from private.workout_posts p where p.user_id = private.require_uid()
$$;

create function public.get_workout_post_status(p_session_id bigint)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_workout_post_status(p_session_id) $$;

create function public.publish_workout_post(p_session_id bigint, p_caption text default '', p_photo text default null)
returns bigint language sql security invoker set search_path = ''
as $$ select private.publish_workout_post(p_session_id, p_caption, p_photo) $$;

create function public.get_workout_posts(p_author_id uuid default null, p_before_id bigint default null)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_workout_posts(p_author_id, p_before_id) $$;

create function public.get_workout_post_photo(p_post_id bigint)
returns text language sql stable security invoker set search_path = ''
as $$ select private.get_workout_post_photo(p_post_id) $$;

create function public.delete_workout_post(p_post_id bigint)
returns void language sql security invoker set search_path = ''
as $$ select private.delete_workout_post(p_post_id) $$;

create or replace function public.export_my_data()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select private.export_my_data_without_coaching()
    || jsonb_build_object('coaching', private.get_coaching(), 'workout_posts', private.export_workout_posts())
$$;

revoke execute on function private.workout_post_remaining(uuid) from public, anon, authenticated;

revoke execute on function private.get_workout_post_status(bigint), private.publish_workout_post(bigint, text, text),
  private.get_workout_posts(uuid, bigint), private.get_workout_post_photo(bigint), private.delete_workout_post(bigint),
  private.export_workout_posts(), public.get_workout_post_status(bigint), public.publish_workout_post(bigint, text, text),
  public.get_workout_posts(uuid, bigint), public.get_workout_post_photo(bigint), public.delete_workout_post(bigint)
from public, anon, authenticated;

grant execute on function private.get_workout_post_status(bigint), private.publish_workout_post(bigint, text, text),
  private.get_workout_posts(uuid, bigint), private.get_workout_post_photo(bigint), private.delete_workout_post(bigint),
  private.export_workout_posts(), public.get_workout_post_status(bigint), public.publish_workout_post(bigint, text, text),
  public.get_workout_posts(uuid, bigint), public.get_workout_post_photo(bigint), public.delete_workout_post(bigint)
to authenticated;
