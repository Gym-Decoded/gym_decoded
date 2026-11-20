-- Gym Decoded – foundation: extensions, private schema, privilege hardening, profiles, onboarding, targets.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Internal helpers live in a schema that PostgREST does not expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- New objects are not reachable by anon / PUBLIC unless granted explicitly.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create or replace function private.normalize_search(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_text, '')))
$$;

create or replace function private.random_code(p_length integer)
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::integer, 1), '')
  from generate_series(1, p_length)
$$;

create or replace function private.array_is_distinct(p_values anyarray)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(cardinality(p_values), 0) = (select count(distinct v) from unnest(p_values) as v)
$$;

grant execute on function private.normalize_search(text) to authenticated, service_role;
grant execute on function private.random_code(integer) to authenticated, service_role;
grant execute on function private.array_is_distinct(anyarray) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.meal_type as enum ('breakfast', 'lunch', 'dinner', 'snack');
create type public.sex as enum ('male', 'female');
create type public.activity_level as enum ('sedentary', 'light', 'active', 'very_active');
create type public.meal_planning_frequency as enum ('never', 'rarely', 'sometimes', 'often', 'always');
create type public.user_goal as enum (
  'lose_weight', 'maintain_weight', 'gain_weight', 'build_muscle',
  'improve_diet', 'plan_meals', 'manage_stress', 'stay_active'
);

-- ---------------------------------------------------------------------------
-- Profiles: public card (visible to signed-in users for search / friends)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null default '',
  avatar_url text,
  invite_code text not null unique default private.random_code(8),
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_active_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_.]{3,30}$'),
  constraint profiles_display_name_length check (char_length(display_name) <= 60),
  constraint profiles_streaks_non_negative check (current_streak >= 0 and longest_streak >= current_streak)
);

comment on table public.profiles is 'Public profile card: username, name, avatar, invite code (QR / link) and login streak.';

create index profiles_search_idx on public.profiles
  using gin (private.normalize_search(username || ' ' || display_name) extensions.gin_trgm_ops);

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;

create policy "Signed-in users can read profile cards" on public.profiles
  for select to authenticated using (true);

create policy "Users can update their own profile card" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Profile details: private body data, habits, goals, consents (owner only)
-- ---------------------------------------------------------------------------

create table public.profile_details (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  goals public.user_goal[] not null default '{}',
  meal_planning public.meal_planning_frequency,
  activity_level public.activity_level,
  sex public.sex,
  age_years smallint,
  age_recorded_on date,
  country_code text not null default 'CZ',
  height_cm numeric(4, 1),
  timezone text not null default 'Europe/Prague',
  default_recovery_hours smallint not null default 48,
  water_glass_ml smallint not null default 250,
  referral_code text,
  referred_by uuid references public.profiles (id) on delete set null,
  personalization_consent boolean not null default false,
  personalization_consented_at timestamptz,
  terms_accepted_at timestamptz,
  terms_version text,
  privacy_version text,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_details_goals_max_3 check (cardinality(goals) <= 3 and private.array_is_distinct(goals)),
  constraint profile_details_age check (age_years between 13 and 120),
  constraint profile_details_height check (height_cm between 80 and 260),
  constraint profile_details_country check (country_code ~ '^[A-Z]{2}$'),
  constraint profile_details_recovery check (default_recovery_hours between 1 and 336),
  constraint profile_details_water_glass check (water_glass_ml between 50 and 2000)
);

comment on column public.profile_details.age_years is 'Age in completed years as entered; current age = age_years + full years since age_recorded_on.';
comment on column public.profile_details.default_recovery_hours is 'Global recovery countdown after a finished workout; workouts.recovery_hours overrides it.';

create index profile_details_referred_by_idx on public.profile_details (referred_by);

create or replace function private.profile_details_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.age_years is distinct from old.age_years then
    new.age_recorded_on := case when new.age_years is null then null else current_date end;
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown time zone %', new.timezone using errcode = '22023';
  end if;
  return new;
end
$$;

create trigger profile_details_before_write before insert or update on public.profile_details
  for each row execute function private.profile_details_before_write();

create trigger profile_details_set_updated_at before update on public.profile_details
  for each row execute function private.set_updated_at();

alter table public.profile_details enable row level security;

create policy "Users can read their own details" on public.profile_details
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Users can update their own details" on public.profile_details
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.profile_details from anon, authenticated;
grant select on public.profile_details to authenticated;
-- Consent and referral columns change only through consent_events / redeem_referral_code().
grant update (
  goals, meal_planning, activity_level, sex, age_years, country_code, height_cm, timezone,
  default_recovery_hours, water_glass_ml, onboarding_completed_at
) on public.profile_details to authenticated;

create or replace function private.current_age(p_age_years smallint, p_recorded_on date)
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when p_age_years is null then null
    else p_age_years + extract(year from age(current_date, coalesce(p_recorded_on, current_date)))::integer
  end
$$;

grant execute on function private.current_age(smallint, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- New auth user -> profile rows
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_base text;
  v_username text;
begin
  v_base := regexp_replace(
    private.normalize_search(coalesce(nullif(v_meta ->> 'username', ''), split_part(coalesce(new.email, ''), '@', 1))),
    '[^a-z0-9_.]', '', 'g'
  );
  v_base := left(v_base, 24);
  if char_length(v_base) < 3 then
    v_base := 'user' || v_base;
  end if;

  v_username := v_base;
  while exists (select 1 from public.profiles where username = v_username) loop
    v_username := v_base || '_' || lpad(floor(random() * 10000)::text, 4, '0');
  end loop;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    v_username,
    left(coalesce(nullif(v_meta ->> 'display_name', ''), nullif(v_meta ->> 'full_name', ''), nullif(v_meta ->> 'name', ''), ''), 60),
    nullif(v_meta ->> 'avatar_url', '')
  );

  insert into public.profile_details (user_id) values (new.id);
  return new;
end
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Referral codes (optional onboarding step)
-- ---------------------------------------------------------------------------

create table public.referral_codes (
  code text primary key,
  description text,
  active boolean not null default true,
  max_uses integer,
  uses integer not null default 0,
  created_at timestamptz not null default now(),
  constraint referral_codes_format check (code ~ '^[A-Z0-9-]{3,32}$'),
  constraint referral_codes_uses check (uses >= 0 and (max_uses is null or max_uses >= 0))
);

comment on table public.referral_codes is 'Promo / partner referral codes. A friend''s profiles.invite_code is accepted as a referral code too.';

alter table public.referral_codes enable row level security;
revoke all on public.referral_codes from anon, authenticated;

create or replace function private.redeem_referral_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_referrer uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.profile_details where user_id = v_uid and referral_code is not null) then
    raise exception 'A referral code has already been redeemed' using errcode = 'P0001';
  end if;

  select id into v_referrer from public.profiles where invite_code = v_code and id <> v_uid;

  if v_referrer is null then
    update public.referral_codes
       set uses = uses + 1
     where code = v_code and active and (max_uses is null or uses < max_uses);
    if not found then
      return false;
    end if;
  end if;

  update public.profile_details
     set referral_code = v_code, referred_by = v_referrer
   where user_id = v_uid;
  return true;
end
$$;

revoke execute on function private.redeem_referral_code(text) from public, anon;
grant execute on function private.redeem_referral_code(text) to authenticated;

create or replace function public.redeem_referral_code(p_code text)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.redeem_referral_code(p_code)
$$;

revoke execute on function public.redeem_referral_code(text) from public, anon;
grant execute on function public.redeem_referral_code(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Activity days and login streak
-- ---------------------------------------------------------------------------

create table public.activity_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  first_seen_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.activity_days enable row level security;

create policy "Users can read their own activity days" on public.activity_days
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.activity_days from anon, authenticated;
grant select on public.activity_days to authenticated;

create or replace function private.user_today(p_user_id uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select timezone from public.profile_details where user_id = p_user_id),
    'Europe/Prague'
  ))::date
$$;

grant execute on function private.user_today(uuid) to authenticated, service_role;

create or replace function private.record_activity()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date;
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  v_today := private.user_today(v_uid);

  insert into public.activity_days (user_id, day) values (v_uid, v_today)
  on conflict do nothing;

  update public.profiles p
     set current_streak = case
           when p.last_active_on = v_today then p.current_streak
           when p.last_active_on = v_today - 1 then p.current_streak + 1
           else 1
         end,
         longest_streak = greatest(p.longest_streak, case
           when p.last_active_on = v_today then p.current_streak
           when p.last_active_on = v_today - 1 then p.current_streak + 1
           else 1
         end),
         last_active_on = v_today
   where p.id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'today', v_today,
    'current_streak', v_profile.current_streak,
    'longest_streak', v_profile.longest_streak,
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

create or replace function public.record_activity()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.record_activity()
$$;

comment on function public.record_activity() is 'Call once when the app opens: marks today as active and returns the login streak.';

revoke execute on function public.record_activity() from public, anon;
grant execute on function public.record_activity() to authenticated;

-- ---------------------------------------------------------------------------
-- Daily nutrition targets (history keeps past days comparable)
-- ---------------------------------------------------------------------------

create type public.target_source as enum ('suggested', 'manual');

create table public.nutrition_targets (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  effective_from date not null default current_date,
  energy_kcal integer not null,
  protein_g integer not null,
  carbs_g integer not null,
  fat_g integer not null,
  sugars_g integer,
  fiber_g integer,
  saturated_fat_g integer,
  salt_g numeric(4, 1),
  water_ml integer not null default 2500,
  source public.target_source not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nutrition_targets_one_per_day unique (user_id, effective_from),
  constraint nutrition_targets_energy check (energy_kcal between 800 and 10000),
  constraint nutrition_targets_macros check (
    protein_g between 0 and 1000 and carbs_g between 0 and 2000 and fat_g between 0 and 1000
  ),
  constraint nutrition_targets_optional check (
    (sugars_g is null or sugars_g between 0 and 1000)
    and (fiber_g is null or fiber_g between 0 and 300)
    and (saturated_fat_g is null or saturated_fat_g between 0 and 500)
    and (salt_g is null or salt_g between 0 and 50)
  ),
  constraint nutrition_targets_water check (water_ml between 0 and 10000)
);

create trigger nutrition_targets_set_updated_at before update on public.nutrition_targets
  for each row execute function private.set_updated_at();

alter table public.nutrition_targets enable row level security;

create policy "Users can read their own targets" on public.nutrition_targets
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own targets" on public.nutrition_targets
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own targets" on public.nutrition_targets
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own targets" on public.nutrition_targets
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.nutrition_targets from anon, authenticated;
grant select, insert, update, delete on public.nutrition_targets to authenticated;

create or replace function public.get_nutrition_target(p_day date default null)
returns public.nutrition_targets
language sql
stable
security invoker
set search_path = ''
as $$
  select t.*
  from public.nutrition_targets t
  where t.user_id = (select auth.uid())
  order by (t.effective_from <= coalesce(p_day, private.user_today(auth.uid()))) desc,
           case when t.effective_from <= coalesce(p_day, private.user_today(auth.uid())) then t.effective_from end desc nulls last,
           t.effective_from asc
  limit 1
$$;

comment on function public.get_nutrition_target(date) is 'Target valid on the given day (latest effective_from <= day, else the earliest target).';

revoke execute on function public.get_nutrition_target(date) from public, anon;
grant execute on function public.get_nutrition_target(date) to authenticated;
