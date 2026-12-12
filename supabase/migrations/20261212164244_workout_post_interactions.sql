create table private.workout_post_likes (
  post_id bigint not null references private.workout_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index workout_post_likes_user_idx on private.workout_post_likes (user_id);

create table private.workout_post_comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references private.workout_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  request_id uuid not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);

create index workout_post_comments_post_idx on private.workout_post_comments (post_id, id desc);

alter table private.workout_post_likes enable row level security;
alter table private.workout_post_comments enable row level security;
revoke all on private.workout_post_likes, private.workout_post_comments from public, anon, authenticated;

create function private.require_workout_post_view(p_post_id bigint, p_viewer uuid)
returns void language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.workout_posts p
    where p.id = p_post_id and (p.user_id = p_viewer or private.are_friends(p_viewer, p.user_id))
  ) then
    raise exception 'Workout post is unavailable' using errcode = 'P0002', hint = 'workout_post_unavailable';
  end if;
end
$$;

revoke execute on function private.require_workout_post_view(bigint, uuid) from public, anon, authenticated;

create or replace function private.get_workout_posts(p_author_id uuid, p_before_id bigint)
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
  ),
  enriched as (
    select posts.*,
      (select count(*) from private.workout_post_likes l where l.post_id = posts.id) as like_count,
      exists (select 1 from private.workout_post_likes l where l.post_id = posts.id and l.user_id = me.id) as liked,
      (select count(*) from private.workout_post_comments c where c.post_id = posts.id) as comment_count
    from posts cross join me
  )
  select coalesce(jsonb_agg(to_jsonb(enriched) order by enriched.id desc), '[]'::jsonb) from enriched
$$;

create function private.set_workout_post_like(p_post_id bigint, p_liked boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.require_workout_post_view(p_post_id, v_uid);
  if p_liked then
    insert into private.workout_post_likes (post_id, user_id)
    values (p_post_id, v_uid)
    on conflict (post_id, user_id) do nothing;
  else
    delete from private.workout_post_likes where post_id = p_post_id and user_id = v_uid;
  end if;

  return (
    select jsonb_build_object('liked', coalesce(bool_or(l.user_id = v_uid), false), 'like_count', count(*))
    from private.workout_post_likes l where l.post_id = p_post_id
  );
end
$$;

create function private.get_workout_post_comments(p_post_id bigint, p_before_id bigint)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_workout_post_view(p_post_id, private.require_uid());
  return (
    select coalesce(jsonb_agg(to_jsonb(comments) order by comments.id desc), '[]'::jsonb)
    from (
      select c.id, c.user_id, c.body, c.created_at, p.username, p.display_name, p.avatar_url
      from private.workout_post_comments c join public.profiles p on p.id = c.user_id
      where c.post_id = p_post_id and (p_before_id is null or c.id < p_before_id)
      order by c.id desc
      limit 21
    ) comments
  );
end
$$;

create function private.add_workout_post_comment(p_post_id bigint, p_body text, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_body text := regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_comment jsonb;
begin
  perform private.require_workout_post_view(p_post_id, v_uid);
  if char_length(v_body) not between 1 and 500 then
    raise exception 'Invalid comment length' using errcode = '22023', hint = 'workout_post_comment_length';
  end if;

  insert into private.workout_post_comments (post_id, user_id, body, request_id)
  values (p_post_id, v_uid, v_body, p_request_id)
  on conflict (user_id, request_id) do nothing;

  select to_jsonb(comment) into v_comment
  from (
    select c.id, c.user_id, c.body, c.created_at, p.username, p.display_name, p.avatar_url
    from private.workout_post_comments c join public.profiles p on p.id = c.user_id
    where c.user_id = v_uid and c.request_id = p_request_id and c.post_id = p_post_id and c.body = v_body
  ) comment;
  if not found then
    raise exception 'Comment request already used' using errcode = '22023';
  end if;

  return jsonb_build_object('comment', v_comment, 'comment_count',
    (select count(*) from private.workout_post_comments c where c.post_id = p_post_id));
end
$$;

create function private.export_workout_post_interactions()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with me as (select private.require_uid() as id)
  select jsonb_build_object(
    'likes', coalesce((select jsonb_agg(jsonb_build_object(
      'post_id', l.post_id, 'created_at', l.created_at
    ) order by l.created_at) from private.workout_post_likes l where l.user_id = me.id), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object(
      'post_id', c.post_id, 'body', c.body, 'created_at', c.created_at
    ) order by c.id) from private.workout_post_comments c where c.user_id = me.id), '[]'::jsonb)
  )
  from me
$$;

create function public.set_workout_post_like(p_post_id bigint, p_liked boolean)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.set_workout_post_like(p_post_id, p_liked) $$;

create function public.get_workout_post_comments(p_post_id bigint, p_before_id bigint default null)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_workout_post_comments(p_post_id, p_before_id) $$;

create function public.add_workout_post_comment(p_post_id bigint, p_body text, p_request_id uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.add_workout_post_comment(p_post_id, p_body, p_request_id) $$;

create or replace function public.export_my_data()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select private.export_my_data_without_coaching() || jsonb_build_object(
    'coaching', private.get_coaching(),
    'workout_posts', private.export_workout_posts(),
    'workout_post_interactions', private.export_workout_post_interactions()
  )
$$;

revoke execute on function private.set_workout_post_like(bigint, boolean), private.get_workout_post_comments(bigint, bigint),
  private.add_workout_post_comment(bigint, text, uuid), private.export_workout_post_interactions(),
  public.set_workout_post_like(bigint, boolean), public.get_workout_post_comments(bigint, bigint),
  public.add_workout_post_comment(bigint, text, uuid)
from public, anon, authenticated;

grant execute on function private.set_workout_post_like(bigint, boolean), private.get_workout_post_comments(bigint, bigint),
  private.add_workout_post_comment(bigint, text, uuid), private.export_workout_post_interactions(),
  public.set_workout_post_like(bigint, boolean), public.get_workout_post_comments(bigint, bigint),
  public.add_workout_post_comment(bigint, text, uuid)
to authenticated;
