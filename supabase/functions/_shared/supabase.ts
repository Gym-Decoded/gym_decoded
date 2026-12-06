import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.0'
// Type-only, so it is erased at runtime and the deployed functions/ folder needs no copy of src/.
import type { Database } from '../../../src/types/database.ts'

type Client = SupabaseClient<Database>

export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function env(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new HttpError(500, `Missing environment variable ${name}`)
  return value
}

/** Service-role client: bypasses RLS, use only after the caller has been authorized. */
export function adminClient(): Client {
  return createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Client acting as the caller, so RLS applies, plus the verified user id. */
export async function userClient(req: Request): Promise<{ client: Client; userId: string; jwt: string }> {
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!jwt) throw new HttpError(401, 'Missing Authorization header')

  const client = createClient<Database>(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser(jwt)
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired session')
  return { client, userId: data.user.id, jwt }
}

/** Scheduled functions are called by pg_cron with the service role key. */
export function requireServiceRole(req: Request): void {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token || token !== env('SUPABASE_SERVICE_ROLE_KEY')) throw new HttpError(401, 'Service role required')
}

export function serve(handler: (req: Request) => Promise<Response>): void {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
    try {
      return await handler(req)
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500
      const message = error instanceof Error ? error.message : String(error)
      if (status >= 500) console.error(error)
      return json({ error: message }, status)
    }
  })
}
