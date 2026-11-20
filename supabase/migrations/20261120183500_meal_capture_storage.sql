-- Gym Decoded – voice / photo meal capture drafts and storage buckets.

create type public.capture_kind as enum ('voice', 'photo');
create type public.capture_status as enum ('pending', 'processing', 'ready', 'failed', 'confirmed', 'discarded');

create table public.food_capture_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.capture_kind not null,
  status public.capture_status not null default 'pending',
  media_path text,
  transcript text,
  logged_on date not null,
  meal public.meal_type,
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  constraint food_capture_drafts_input check (media_path is not null or transcript is not null),
  constraint food_capture_drafts_media_path check (media_path is null or media_path like user_id::text || '/%'),
  constraint food_capture_drafts_transcript_length check (char_length(transcript) <= 4000),
  constraint food_capture_drafts_result check (result is null or jsonb_typeof(result -> 'items') = 'array')
);

comment on table public.food_capture_drafts is 'Dictated or photographed meal awaiting review. The analyze-meal Edge Function fills result = {items: [{name, food_id?, quantity, base_unit, nutrients, confidence}]}; the user edits and calls confirm_capture_draft().';
comment on column public.food_capture_drafts.transcript is 'Voice: speech-to-text result, editable by the user before analysis.';

create index food_capture_drafts_user_idx on public.food_capture_drafts (user_id, created_at desc);

create trigger food_capture_drafts_set_updated_at before update on public.food_capture_drafts
  for each row execute function private.set_updated_at();

-- Users may only discard / re-queue a draft (or confirm it via confirm_capture_draft);
-- processing states are written by the analyze-meal Edge Function (service role).
create or replace function private.food_capture_drafts_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('role', true) = 'authenticated' then
    if tg_op = 'INSERT' and new.status <> 'pending' then
      raise exception 'New drafts must be pending' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.status is distinct from old.status
       and not (new.status in ('pending', 'discarded') and old.status in ('pending', 'ready', 'failed'))
       and not (new.status = 'confirmed' and new.confirmed_at is not null and old.status in ('pending', 'ready', 'failed')) then
      raise exception 'Status % cannot be set by the client', new.status using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create trigger food_capture_drafts_guard before insert or update on public.food_capture_drafts
  for each row execute function private.food_capture_drafts_guard();

alter table public.food_capture_drafts enable row level security;

create policy "Owner can read capture drafts" on public.food_capture_drafts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owner can create capture drafts" on public.food_capture_drafts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owner can update capture drafts" on public.food_capture_drafts
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owner can delete capture drafts" on public.food_capture_drafts
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.food_capture_drafts from anon, authenticated;
grant select, delete on public.food_capture_drafts to authenticated;
grant insert (kind, media_path, transcript, logged_on, meal) on public.food_capture_drafts to authenticated;
grant update (status, transcript, logged_on, meal, confirmed_at) on public.food_capture_drafts to authenticated;

create or replace function public.confirm_capture_draft(
  p_draft_id uuid,
  p_items jsonb,
  p_meal public.meal_type default null,
  p_day date default null,
  p_name text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_draft public.food_capture_drafts;
  v_meal public.meal_type;
  v_result jsonb;
begin
  perform private.require_uid();
  select * into v_draft from public.food_capture_drafts where id = p_draft_id for update;
  if not found then
    raise exception 'Draft % not found', p_draft_id using errcode = 'P0002';
  end if;
  if v_draft.status not in ('ready', 'pending', 'failed') then
    raise exception 'Draft is %', v_draft.status using errcode = '22023';
  end if;

  v_meal := coalesce(p_meal, v_draft.meal);
  if v_meal is null then
    raise exception 'Meal is required' using errcode = '22023';
  end if;

  v_result := public.log_custom_meal(
    coalesce(nullif(btrim(p_name), ''), case v_draft.kind when 'photo' then 'Jídlo z fotky' else 'Nadiktované jídlo' end),
    v_meal,
    coalesce(p_items, v_draft.result -> 'items'),
    array[coalesce(p_day, v_draft.logged_on)],
    false,
    null,
    v_draft.kind::text::public.log_source
  );

  update public.food_capture_drafts
     set status = 'confirmed', confirmed_at = now(), meal = v_meal
   where id = p_draft_id;

  return v_result;
end
$$;

comment on function public.confirm_capture_draft(uuid, jsonb, public.meal_type, date, text) is
  'Logs the reviewed items of a voice/photo draft as one composed meal and marks the draft confirmed.';

revoke execute on function public.confirm_capture_draft(uuid, jsonb, public.meal_type, date, text) from public, anon;
grant execute on function public.confirm_capture_draft(uuid, jsonb, public.meal_type, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage buckets. Objects live under "<user id>/..." in every bucket.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('meal-captures', 'meal-captures', false, 15728640, array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
    'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-m4a'
  ]),
  ('complaint-photos', 'complaint-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Avatar images are publicly readable" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

create policy "Users manage files in their own folder: select" on storage.objects
  for select to authenticated
  using (bucket_id in ('meal-captures', 'complaint-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users manage files in their own folder: insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users manage files in their own folder: update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users manage files in their own folder: delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('avatars', 'meal-captures', 'complaint-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
