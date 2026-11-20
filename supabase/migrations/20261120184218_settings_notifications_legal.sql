-- Gym Decoded – settings: reminders + push delivery, consent log, legal documents, transactional e-mail outbox.

create type public.reminder_kind as enum ('meal', 'water', 'workout', 'daily_check');
create type public.push_platform as enum ('web', 'ios', 'android');
create type public.consent_kind as enum (
  'terms', 'privacy', 'personalization', 'analytics_cookies', 'marketing_cookies', 'marketing_emails'
);

-- Admins are marked in auth app_metadata ({"role": "admin"}), which users cannot edit.
create or replace function private.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

grant execute on function private.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Reminders
-- ---------------------------------------------------------------------------

create table public.reminders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.reminder_kind not null,
  meal public.meal_type,
  enabled boolean not null default false,
  times time[] not null default '{}',
  interval_minutes smallint,
  window_start time,
  window_end time,
  weekdays smallint[] not null default '{1,2,3,4,5,6,7}',
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reminders_unique_kind unique nulls not distinct (user_id, kind, meal),
  constraint reminders_meal_only_for_meal check ((kind = 'meal') = (meal is not null)),
  constraint reminders_interval check (interval_minutes between 15 and 720),
  constraint reminders_window check ((window_start is null) = (window_end is null) and (window_start is null or window_start < window_end)),
  constraint reminders_weekdays check (weekdays <@ '{1,2,3,4,5,6,7}'::smallint[] and private.array_is_distinct(weekdays)),
  constraint reminders_times check (cardinality(times) <= 12 and private.array_is_distinct(times)),
  constraint reminders_schedule check (cardinality(times) > 0 or interval_minutes is not null)
);

comment on table public.reminders is 'Meal (per meal), water (interval within a window), workout (training weekdays + time) and daily diary check reminders. weekdays use ISO numbering 1 = Monday.';

create trigger reminders_set_updated_at before update on public.reminders
  for each row execute function private.set_updated_at();

alter table public.reminders enable row level security;

create policy "Owner can read reminders" on public.reminders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can update reminders" on public.reminders
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.reminders from anon, authenticated;
grant select on public.reminders to authenticated;
grant update (enabled, times, interval_minutes, window_start, window_end, weekdays) on public.reminders to authenticated;

create or replace function private.create_default_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.reminders (user_id, kind, meal, times, interval_minutes, window_start, window_end, weekdays) values
    (new.id, 'meal', 'breakfast', '{08:00}', null, null, null, '{1,2,3,4,5,6,7}'),
    (new.id, 'meal', 'lunch', '{12:00}', null, null, null, '{1,2,3,4,5,6,7}'),
    (new.id, 'meal', 'dinner', '{18:30}', null, null, null, '{1,2,3,4,5,6,7}'),
    (new.id, 'meal', 'snack', '{15:30}', null, null, null, '{1,2,3,4,5,6,7}'),
    (new.id, 'water', null, '{}', 120, '08:00', '20:00', '{1,2,3,4,5,6,7}'),
    (new.id, 'workout', null, '{17:00}', null, null, null, '{1,3,5}'),
    (new.id, 'daily_check', null, '{21:00}', null, null, null, '{1,2,3,4,5,6,7}')
  on conflict do nothing;
  return new;
end
$$;

revoke execute on function private.create_default_reminders() from public, anon, authenticated;

create trigger profiles_create_default_reminders after insert on public.profiles
  for each row execute function private.create_default_reminders();

-- ---------------------------------------------------------------------------
-- Push subscriptions (Web Push endpoint or FCM / APNs token)
-- ---------------------------------------------------------------------------

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform public.push_platform not null,
  endpoint text not null,
  p256dh text,
  auth_secret text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint push_subscriptions_unique unique (user_id, endpoint),
  constraint push_subscriptions_web_keys check (platform <> 'web' or (p256dh is not null and auth_secret is not null))
);

alter table public.push_subscriptions enable row level security;

create policy "Owner can read push subscriptions" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can register push subscriptions" on public.push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can refresh push subscriptions" on public.push_subscriptions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can remove push subscriptions" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant insert (platform, endpoint, p256dh, auth_secret, user_agent) on public.push_subscriptions to authenticated;
grant update (p256dh, auth_secret, user_agent, last_seen_at) on public.push_subscriptions to authenticated;

-- Called every few minutes by the send-reminders Edge Function (service role only).
create or replace function public.claim_due_reminders(p_now timestamptz default now(), p_window_minutes integer default 5)
returns table (
  reminder_id bigint,
  user_id uuid,
  kind public.reminder_kind,
  meal public.meal_type,
  title text,
  body text,
  subscriptions jsonb
)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with candidates as (
    select r.*, (p_now at time zone coalesce(pd.timezone, 'Europe/Prague')) as local_ts
    from public.reminders r
    left join public.profile_details pd on pd.user_id = r.user_id
    where r.enabled
  ),
  due as (
    select c.id
    from candidates c
    where extract(isodow from c.local_ts)::smallint = any (c.weekdays)
      and (
        (cardinality(c.times) > 0 and exists (
          select 1 from unnest(c.times) t
          where t <= c.local_ts::time
            and t > (c.local_ts - make_interval(mins => p_window_minutes))::time
        ) and (c.last_sent_at is null or c.last_sent_at < p_now - make_interval(mins => p_window_minutes)))
        or
        (c.interval_minutes is not null
          and (c.window_start is null or c.local_ts::time between c.window_start and c.window_end)
          and (c.last_sent_at is null or c.last_sent_at <= p_now - make_interval(mins => c.interval_minutes)))
      )
      and not (
        c.kind = 'meal' and exists (
          select 1 from public.food_log_entries e
          where e.user_id = c.user_id and e.logged_on = c.local_ts::date and e.meal = c.meal
        )
      )
      and not (
        c.kind = 'workout' and exists (
          select 1 from public.workout_sessions s
          where s.user_id = c.user_id and s.performed_on = c.local_ts::date
        )
      )
  ),
  claimed as (
    update public.reminders r set last_sent_at = p_now
    from due where r.id = due.id
    returning r.id, r.user_id, r.kind, r.meal
  )
  select
    c.id, c.user_id, c.kind, c.meal,
    case c.kind
      when 'meal' then 'Zapiš si ' || case c.meal
        when 'breakfast' then 'snídani' when 'lunch' then 'oběd' when 'dinner' then 'večeři' else 'svačinu' end
      when 'water' then 'Čas na sklenici vody'
      when 'workout' then 'Dnes je tréninkový den'
      else 'Zkontroluj dnešní zápis'
    end,
    case c.kind
      when 'meal' then 'Pár vteřin teď ušetří dohledávání večer.'
      when 'water' then 'Přidej si ji do pitného režimu.'
      when 'workout' then 'Tvoje sestava je připravená.'
      else 'Doplň jídlo, pití nebo váhu, ať máš den kompletní.'
    end,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ps.id, 'platform', ps.platform, 'endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth', ps.auth_secret
      ))
      from public.push_subscriptions ps where ps.user_id = c.user_id
    ), '[]'::jsonb)
  from claimed c;
end
$$;

revoke execute on function public.claim_due_reminders(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Consent log (terms, privacy, personalization, cookies) – append-only
-- ---------------------------------------------------------------------------

create table public.consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.consent_kind not null,
  granted boolean not null,
  document_version text,
  source text not null default 'app',
  created_at timestamptz not null default now(),
  constraint consent_events_source check (source in ('app', 'web', 'onboarding', 'settings'))
);

create index consent_events_user_kind_idx on public.consent_events (user_id, kind, created_at desc);

alter table public.consent_events enable row level security;

create policy "Owner can read consent history" on public.consent_events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can record consents" on public.consent_events
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on public.consent_events from anon, authenticated;
grant select on public.consent_events to authenticated;
grant insert (kind, granted, document_version, source) on public.consent_events to authenticated;

create or replace function private.apply_consent_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'personalization' then
    update public.profile_details
       set personalization_consent = new.granted,
           personalization_consented_at = case when new.granted then new.created_at end
     where user_id = new.user_id;
  elsif new.kind = 'terms' and new.granted then
    update public.profile_details
       set terms_accepted_at = new.created_at, terms_version = new.document_version
     where user_id = new.user_id;
  elsif new.kind = 'privacy' and new.granted then
    update public.profile_details set privacy_version = new.document_version where user_id = new.user_id;
  end if;
  return new;
end
$$;

revoke execute on function private.apply_consent_event() from public, anon, authenticated;

create trigger consent_events_apply after insert on public.consent_events
  for each row execute function private.apply_consent_event();

create view public.my_consents
with (security_invoker = true)
as
select distinct on (kind) kind, granted, document_version, source, created_at
from public.consent_events
where user_id = (select auth.uid())
order by kind, created_at desc, id desc;

revoke all on public.my_consents from anon, authenticated;
grant select on public.my_consents to authenticated;

-- ---------------------------------------------------------------------------
-- Legal documents (terms, privacy, cookies, shop terms, returns, complaints)
-- ---------------------------------------------------------------------------

create table public.legal_documents (
  id bigint generated always as identity primary key,
  kind text not null,
  version text not null,
  title text not null,
  body_md text not null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  constraint legal_documents_kind check (kind in (
    'terms_of_use', 'privacy_policy', 'cookies_policy', 'shop_terms', 'returns_policy', 'complaints_policy'
  )),
  constraint legal_documents_version_key unique (kind, version)
);

alter table public.legal_documents enable row level security;

create policy "Anyone can read published legal documents" on public.legal_documents
  for select to anon, authenticated using (published_at is not null and published_at <= now());
create policy "Admins manage legal documents" on public.legal_documents
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

revoke all on public.legal_documents from anon, authenticated;
grant select on public.legal_documents to anon, authenticated;
grant insert, update, delete on public.legal_documents to authenticated;

create view public.current_legal_documents
with (security_invoker = true)
as
select distinct on (kind) id, kind, version, title, body_md, published_at
from public.legal_documents
where published_at is not null and published_at <= now()
order by kind, published_at desc;

revoke all on public.current_legal_documents from anon, authenticated;
grant select on public.current_legal_documents to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Transactional e-mail outbox (order confirmations, returns, complaints)
-- ---------------------------------------------------------------------------

create table private.email_outbox (
  id bigint generated always as identity primary key,
  kind text not null,
  to_email text not null,
  user_id uuid references public.profiles (id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  locked_until timestamptz,
  attempts smallint not null default 0,
  sent_at timestamptz,
  last_error text
);

create index email_outbox_pending_idx on private.email_outbox (created_at) where sent_at is null;
create index email_outbox_user_id_idx on private.email_outbox (user_id);

revoke all on private.email_outbox from public, anon, authenticated;

create or replace function private.enqueue_email(p_kind text, p_to text, p_user_id uuid, p_payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.email_outbox (kind, to_email, user_id, payload) values (p_kind, p_to, p_user_id, p_payload)
$$;

revoke execute on function private.enqueue_email(text, text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.claim_email_outbox(p_limit integer default 20)
returns setof private.email_outbox
language sql
security invoker
set search_path = ''
as $$
  update private.email_outbox o
     set locked_until = now() + interval '5 minutes', attempts = o.attempts + 1
   where o.id in (
     select id from private.email_outbox
     where sent_at is null and attempts < 5 and (locked_until is null or locked_until < now())
     order by created_at
     limit least(greatest(coalesce(p_limit, 20), 1), 100)
     for update skip locked
   )
  returning o.*
$$;

create or replace function public.complete_email_outbox(p_id bigint, p_error text default null)
returns void
language sql
security invoker
set search_path = ''
as $$
  update private.email_outbox
     set sent_at = case when p_error is null then now() end,
         last_error = p_error,
         locked_until = null
   where id = p_id
$$;

revoke execute on function public.claim_email_outbox(integer) from public, anon, authenticated;
revoke execute on function public.complete_email_outbox(bigint, text) from public, anon, authenticated;
grant execute on function public.claim_email_outbox(integer) to service_role;
grant execute on function public.complete_email_outbox(bigint, text) to service_role;
grant usage on schema private to service_role;
grant select, update on private.email_outbox to service_role;
