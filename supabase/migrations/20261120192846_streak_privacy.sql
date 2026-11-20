-- Gym Decoded – #28: the login streak is private unless the owner shares it with confirmed friends.
--
-- The streak used to live on public.profiles, which every signed-in user can read for search and
-- friend cards, so `select current_streak from profiles` exposed it regardless of share_streak.
-- It now lives in an owner-only table; friends get it solely through private.shared_snapshot().

create table public.login_streaks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_active_on date,
  updated_at timestamptz not null default now(),
  constraint login_streaks_non_negative check (current_streak >= 0 and longest_streak >= current_streak)
);

comment on table public.login_streaks is 'Private login streak (owner only). Friends see it only via get_friends()/get_friend_snapshot() when share_streak is on.';

alter table public.login_streaks enable row level security;

create policy "Owner can read their login streak" on public.login_streaks
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.login_streaks from anon, authenticated;
grant select on public.login_streaks to authenticated;

insert into public.login_streaks (user_id, current_streak, longest_streak, last_active_on)
select id, current_streak, longest_streak, last_active_on from public.profiles
on conflict (user_id) do nothing;

alter table public.profiles drop constraint profiles_streaks_non_negative;
alter table public.profiles drop column current_streak;
alter table public.profiles drop column longest_streak;
alter table public.profiles drop column last_active_on;

comment on table public.profiles is 'Public profile card visible to signed-in users: username, name, avatar and invite code. Holds no statistics.';

create or replace function private.record_activity()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date;
  v_streak public.login_streaks;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  v_today := private.user_today(v_uid);

  insert into public.activity_days (user_id, day) values (v_uid, v_today)
  on conflict do nothing;

  insert into public.login_streaks as s (user_id, current_streak, longest_streak, last_active_on)
  values (v_uid, 1, 1, v_today)
  on conflict (user_id) do update
     set current_streak = case
           when s.last_active_on = v_today then s.current_streak
           when s.last_active_on = v_today - 1 then s.current_streak + 1
           else 1
         end,
         longest_streak = greatest(s.longest_streak, case
           when s.last_active_on = v_today then s.current_streak
           when s.last_active_on = v_today - 1 then s.current_streak + 1
           else 1
         end),
         last_active_on = v_today,
         updated_at = now()
  returning * into v_streak;

  return jsonb_build_object(
    'today', v_today,
    'current_streak', v_streak.current_streak,
    'longest_streak', v_streak.longest_streak,
    'last_7_days', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'active', a.day is not null) order by d)
      from generate_series(v_today - 6, v_today, interval '1 day') as d
      left join public.activity_days a on a.user_id = v_uid and a.day = d::date
    )
  );
end
$$;

revoke execute on function private.record_activity() from public, anon;
grant execute on function private.record_activity() to authenticated;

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
  v_streak public.login_streaks;
  v_today date;
  v_result jsonb;
  v_weight jsonb;
  v_day jsonb;
  v_target public.nutrition_targets;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_owner is null or (v_uid <> p_owner and not private.are_friends(v_uid, p_owner)) then
    return null;
  end if;

  select * into v_profile from public.profiles where id = p_owner;
  if not found then
    return null;
  end if;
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
    select * into v_streak from public.login_streaks where user_id = p_owner;
    v_result := v_result || jsonb_build_object('streak', jsonb_build_object(
      'current', case when v_streak.last_active_on >= v_today - 1 then coalesce(v_streak.current_streak, 0) else 0 end,
      'longest', coalesce(v_streak.longest_streak, 0)
    ));
  end if;

  return v_result;
end
$$;

revoke execute on function private.shared_snapshot(uuid) from public, anon;
grant execute on function private.shared_snapshot(uuid) to authenticated;

-- Owner-facing streak read for the home header (does not mark today as active).
create or replace function public.get_my_streak()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'today', private.user_today((select auth.uid())),
    'current_streak', case
      when s.last_active_on >= private.user_today((select auth.uid())) - 1 then s.current_streak else 0 end,
    'longest_streak', coalesce(s.longest_streak, 0),
    'last_active_on', s.last_active_on
  )
  from (select 1) one
  left join public.login_streaks s on s.user_id = (select auth.uid())
  where (select auth.uid()) is not null
$$;

revoke execute on function public.get_my_streak() from public, anon;
grant execute on function public.get_my_streak() to authenticated;
