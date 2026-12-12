alter table private.workout_post_comments
  add column thread_id bigint references private.workout_post_comments (id) on delete set null,
  add column parent_comment_id bigint references private.workout_post_comments (id) on delete set null;

create index workout_post_comments_thread_idx on private.workout_post_comments (thread_id, post_id, id desc);
create index workout_post_comments_parent_idx on private.workout_post_comments (parent_comment_id)
  where parent_comment_id is not null;

drop function public.get_workout_post_comments(bigint, bigint);
drop function public.add_workout_post_comment(bigint, text, uuid);
drop function private.get_workout_post_comments(bigint, bigint);
drop function private.add_workout_post_comment(bigint, text, uuid);

create function private.get_workout_post_comments(p_post_id bigint, p_before_id bigint, p_thread_id bigint)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_workout_post_view(p_post_id, private.require_uid());
  return (
    select coalesce(jsonb_agg(to_jsonb(comments) order by comments.id desc), '[]'::jsonb)
    from (
      select c.id, c.user_id, c.body, c.created_at, p.username, p.display_name, p.avatar_url,
        c.thread_id, c.parent_comment_id, parent_profile.username as parent_username,
        case when c.thread_id is null then (
          select count(*) from private.workout_post_comments r where r.thread_id = c.id and r.post_id = c.post_id
        ) else 0 end as reply_count
      from private.workout_post_comments c
      join public.profiles p on p.id = c.user_id
      left join private.workout_post_comments parent on parent.id = c.parent_comment_id and parent.post_id = c.post_id
      left join public.profiles parent_profile on parent_profile.id = parent.user_id
      where c.post_id = p_post_id and (p_before_id is null or c.id < p_before_id)
        and ((p_thread_id is null and c.thread_id is null) or c.thread_id = p_thread_id)
      order by c.id desc
      limit 21
    ) comments
  );
end
$$;

create function private.add_workout_post_comment(p_post_id bigint, p_body text, p_request_id uuid, p_parent_comment_id bigint)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_body text := regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_thread_id bigint;
  v_comment jsonb;
begin
  perform private.require_workout_post_view(p_post_id, v_uid);
  if char_length(v_body) not between 1 and 500 then
    raise exception 'Invalid comment length' using errcode = '22023', hint = 'workout_post_comment_length';
  end if;

  if p_parent_comment_id is not null then
    select coalesce(c.thread_id, c.id) into v_thread_id
    from private.workout_post_comments c
    where c.id = p_parent_comment_id and c.post_id = p_post_id
    for key share;
    if not found then
      raise exception 'Parent comment is unavailable' using errcode = 'P0002', hint = 'workout_post_comment_unavailable';
    end if;
  end if;

  insert into private.workout_post_comments (post_id, user_id, body, request_id, thread_id, parent_comment_id)
  values (p_post_id, v_uid, v_body, p_request_id, v_thread_id, p_parent_comment_id)
  on conflict (user_id, request_id) do nothing;

  select to_jsonb(comment) into v_comment
  from (
    select c.id, c.user_id, c.body, c.created_at, p.username, p.display_name, p.avatar_url,
      c.thread_id, c.parent_comment_id, parent_profile.username as parent_username,
      case when c.thread_id is null then (
        select count(*) from private.workout_post_comments r where r.thread_id = c.id and r.post_id = c.post_id
      ) else 0 end as reply_count
    from private.workout_post_comments c
    join public.profiles p on p.id = c.user_id
    left join private.workout_post_comments parent on parent.id = c.parent_comment_id and parent.post_id = c.post_id
    left join public.profiles parent_profile on parent_profile.id = parent.user_id
    where c.user_id = v_uid and c.request_id = p_request_id and c.post_id = p_post_id and c.body = v_body
      and c.parent_comment_id is not distinct from p_parent_comment_id
  ) comment;
  if not found then
    raise exception 'Comment request already used' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'comment', v_comment,
    'comment_count', (select count(*) from private.workout_post_comments c where c.post_id = p_post_id),
    'thread_reply_count', (select count(*) from private.workout_post_comments c where c.thread_id = v_thread_id and c.post_id = p_post_id)
  );
end
$$;

create or replace function private.export_workout_post_interactions()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with me as (select private.require_uid() as id)
  select jsonb_build_object(
    'likes', coalesce((select jsonb_agg(jsonb_build_object(
      'post_id', l.post_id, 'created_at', l.created_at
    ) order by l.created_at) from private.workout_post_likes l where l.user_id = me.id), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'post_id', c.post_id, 'body', c.body, 'created_at', c.created_at,
      'thread_id', c.thread_id, 'parent_comment_id', c.parent_comment_id
    ) order by c.id) from private.workout_post_comments c where c.user_id = me.id), '[]'::jsonb)
  )
  from me
$$;

create function public.get_workout_post_comments(p_post_id bigint, p_before_id bigint default null, p_thread_id bigint default null)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_workout_post_comments(p_post_id, p_before_id, p_thread_id) $$;

create function public.add_workout_post_comment(p_post_id bigint, p_body text, p_request_id uuid, p_parent_comment_id bigint default null)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.add_workout_post_comment(p_post_id, p_body, p_request_id, p_parent_comment_id) $$;

revoke execute on function
  private.get_workout_post_comments(bigint, bigint, bigint), private.add_workout_post_comment(bigint, text, uuid, bigint),
  public.get_workout_post_comments(bigint, bigint, bigint), public.add_workout_post_comment(bigint, text, uuid, bigint)
from public, anon, authenticated;

grant execute on function
  private.get_workout_post_comments(bigint, bigint, bigint), private.add_workout_post_comment(bigint, text, uuid, bigint),
  public.get_workout_post_comments(bigint, bigint, bigint), public.add_workout_post_comment(bigint, text, uuid, bigint)
to authenticated;
