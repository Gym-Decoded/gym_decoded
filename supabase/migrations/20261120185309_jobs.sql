-- Gym Decoded – background jobs (pg_cron → Edge Functions) and API-friendly outbox RPC.
--
-- The jobs read two Vault secrets; until they exist the jobs are no-ops:
--   select vault.create_secret('https://supabase.gymdecoded.com', 'project_url');
--   select vault.create_secret('<service role key>', 'service_role_key');

create extension if not exists pg_cron;

-- PostgREST cannot expose a function returning a row type from the unexposed private schema.
drop function if exists public.claim_email_outbox(integer);

create or replace function public.claim_email_outbox(p_limit integer default 20)
returns table (id bigint, kind text, to_email text, user_id uuid, payload jsonb, attempts smallint)
language sql
security invoker
set search_path = ''
as $$
  update private.email_outbox o
     set locked_until = now() + interval '5 minutes', attempts = o.attempts + 1
   where o.id in (
     select e.id from private.email_outbox e
     where e.sent_at is null and e.attempts < 5 and (e.locked_until is null or e.locked_until < now())
     order by e.created_at
     limit least(greatest(coalesce(p_limit, 20), 1), 100)
     for update skip locked
   )
  returning o.id, o.kind, o.to_email, o.user_id, o.payload, o.attempts
$$;

revoke execute on function public.claim_email_outbox(integer) from public, anon, authenticated;
grant execute on function public.claim_email_outbox(integer) to service_role;

create or replace function private.invoke_edge_function(p_name text, p_body jsonb default '{}'::jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'service_role_key';
  if v_url is null or v_key is null then
    return null;
  end if;
  return net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/' || p_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
    body := p_body,
    timeout_milliseconds := 30000
  );
end
$$;

revoke execute on function private.invoke_edge_function(text, jsonb) from public, anon, authenticated;

select cron.schedule('gd-send-reminders', '*/5 * * * *', $$select private.invoke_edge_function('send-reminders')$$);
select cron.schedule('gd-send-emails', '* * * * *',
  $$select private.invoke_edge_function('send-emails') where exists (select 1 from private.email_outbox where sent_at is null and attempts < 5)$$);
-- Storage objects cannot be deleted with SQL, so the function removes old capture media through the Storage API.
select cron.schedule('gd-purge-captures', '17 3 * * *', $$select private.invoke_edge_function('purge-captures')$$);
