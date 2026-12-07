-- Profile writes that used to be several client requests are single transactions:
-- the profile card and details together, the current legal documents, and the end of onboarding.

create or replace function public.save_profile(p_profile jsonb default '{}', p_details jsonb default '{}')
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  -- Keys missing from a patch keep their value; only the user-editable columns are written.
  if p_profile <> '{}'::jsonb then
    update public.profiles p
       set (username, display_name) = (select r.username, r.display_name from jsonb_populate_record(p, p_profile) r)
     where p.id = v_uid;
  end if;
  if p_details <> '{}'::jsonb then
    update public.profile_details d
       set (goals, meal_planning, activity_level, sex, age_years, country_code, height_cm, timezone,
            default_recovery_hours, water_glass_ml, allow_friend_requests)
         = (select r.goals, r.meal_planning, r.activity_level, r.sex, r.age_years, r.country_code, r.height_cm, r.timezone,
                   r.default_recovery_hours, r.water_glass_ml, r.allow_friend_requests
            from jsonb_populate_record(d, p_details) r)
     where d.user_id = v_uid;
  end if;

  return (
    select jsonb_build_object('profile', to_jsonb(p), 'details', to_jsonb(d))
    from public.profiles p
    join public.profile_details d on d.user_id = p.id
    where p.id = v_uid
  );
end
$$;

comment on function public.save_profile(jsonb, jsonb) is
  'Updates the caller''s profile card {username, display_name} and details in one transaction and returns {profile, details}.';

revoke execute on function public.save_profile(jsonb, jsonb) from public, anon;
grant execute on function public.save_profile(jsonb, jsonb) to authenticated;

create or replace function public.accept_current_legal_documents(p_source text default 'app')
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.consent_events (kind, granted, source, document_version)
  select v.kind, true, p_source, d.version
  from (values ('terms'::public.consent_kind, 'terms_of_use'), ('privacy'::public.consent_kind, 'privacy_policy')) as v (kind, document_kind)
  left join public.current_legal_documents d on d.kind::text = v.document_kind
  where not exists (
    select 1 from public.my_consents c
    where c.kind = v.kind and c.granted and c.document_version is not distinct from d.version
  )
$$;

comment on function public.accept_current_legal_documents(text) is
  'Records acceptance of the current terms of use and privacy policy unless the caller already accepted these versions.';

revoke execute on function public.accept_current_legal_documents(text) from public, anon;
grant execute on function public.accept_current_legal_documents(text) to authenticated;

create or replace function public.complete_onboarding(
  p_effective_from date,
  p_target_source public.target_source default null,
  p_target jsonb default null
)
returns public.profile_details
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.profile_details;
begin
  if p_target_source = 'suggested' then
    perform public.apply_suggested_nutrition_targets(p_effective_from);
  elsif p_target_source = 'manual' then
    insert into public.nutrition_targets (user_id, effective_from, energy_kcal, protein_g, carbs_g, fat_g, water_ml, source)
    values (v_uid, p_effective_from, (p_target ->> 'energy_kcal')::integer, (p_target ->> 'protein_g')::integer,
            (p_target ->> 'carbs_g')::integer, (p_target ->> 'fat_g')::integer, (p_target ->> 'water_ml')::integer, 'manual')
    on conflict (user_id, effective_from) do update set
      energy_kcal = excluded.energy_kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g,
      fat_g = excluded.fat_g, water_ml = excluded.water_ml, source = excluded.source;
  end if;

  update public.profile_details
     set onboarding_completed_at = coalesce(onboarding_completed_at, now())
   where user_id = v_uid
  returning * into v_row;
  return v_row;
end
$$;

comment on function public.complete_onboarding(date, public.target_source, jsonb) is
  'Applies the plan shown at the end of onboarding (suggested, manual {energy_kcal, protein_g, carbs_g, fat_g, water_ml}, '
  'or null to keep the current target) and marks onboarding as completed, in one transaction.';

revoke execute on function public.complete_onboarding(date, public.target_source, jsonb) from public, anon;
grant execute on function public.complete_onboarding(date, public.target_source, jsonb) to authenticated;
