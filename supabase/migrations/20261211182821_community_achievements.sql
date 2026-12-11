alter table public.sharing_settings
  add column share_achievements boolean not null default false;

grant update (share_achievements) on public.sharing_settings to authenticated;

-- The owner reads progress through RLS. Profile snapshots expose only earned tiers.
create function private.achievement_progress(p_owner uuid)
returns table (achievement_id text, milestones integer[], progress integer, tier integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with goals as (
    select array[1, 10, 50, 150] as workouts,
           array[1, 7, 30, 100] as diary,
           array[7, 30, 90, 365] as streak
  ), totals as (
    select
      (select count(*)::integer from (
        select 1 from public.workout_sessions
        where user_id = p_owner and status = 'completed'
        limit (select workouts[4] from goals)
      ) workouts) as workouts,
      (select count(*)::integer from (
        select distinct logged_on from public.food_log_entries
        where user_id = p_owner and kind = 'food' and logged_on <= private.user_today(p_owner)
        order by logged_on desc
        limit (select diary[4] from goals)
      ) diary_days) as diary,
      coalesce((select longest_streak from public.login_streaks where user_id = p_owner), 0) as streak
  )
  select medal.id, medal.milestones, least(medal.total, medal.milestones[4]),
         (select count(*)::integer from unnest(medal.milestones) goal where goal <= medal.total)
  from totals cross join goals
  cross join lateral (values
    ('workout', totals.workouts, goals.workouts),
    ('diary', totals.diary, goals.diary),
    ('streak', totals.streak, goals.streak)
  ) as medal(id, total, milestones)
  where p_owner is not null;
$$;

revoke execute on function private.achievement_progress(uuid) from public, anon;
grant execute on function private.achievement_progress(uuid) to authenticated;

create function public.get_my_achievements()
returns table (achievement_id text, milestones integer[], progress integer, tier integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.achievement_progress((select auth.uid()));
$$;

revoke execute on function public.get_my_achievements() from public, anon;
grant execute on function public.get_my_achievements() to authenticated;

create function private.shared_snapshot_with_achievements(p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- The existing snapshot verifies authentication and confirmed friendship.
  v_snapshot jsonb := private.shared_snapshot(p_owner);
begin
  if v_snapshot is null or not exists (
    select 1 from public.sharing_settings where user_id = p_owner and share_achievements
  ) then
    return v_snapshot;
  end if;

  return v_snapshot || jsonb_build_object('achievements', (
    select coalesce(jsonb_agg(
      jsonb_build_object('id', a.achievement_id, 'tier', a.tier) order by a.achievement_id
    ), '[]'::jsonb)
    from private.achievement_progress(p_owner) a
    where a.tier > 0
  ));
end
$$;

revoke execute on function private.shared_snapshot_with_achievements(uuid) from public, anon;
grant execute on function private.shared_snapshot_with_achievements(uuid) to authenticated;

create or replace function public.get_friends()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    private.shared_snapshot_with_achievements(f.friend_id) || jsonb_build_object('friends_since', f.since)
    order by f.since desc
  ), '[]'::jsonb)
  from (
    select case when r.requester_id = (select auth.uid()) then r.addressee_id else r.requester_id end as friend_id,
           coalesce(r.responded_at, r.created_at) as since
    from public.friend_requests r
    where r.status = 'accepted' and (select auth.uid()) in (r.requester_id, r.addressee_id)
  ) f
$$;

create or replace function public.get_friend_snapshot(p_user_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.shared_snapshot_with_achievements(p_user_id)
$$;

create or replace function public.preview_my_sharing()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.shared_snapshot_with_achievements((select auth.uid()))
$$;
