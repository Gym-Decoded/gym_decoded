import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey)

const REQUEST_TIMEOUT_MS = 15_000

/** Every API call gets a timeout so a hanging VPS never leaves the UI spinning forever. */
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
  return fetch(input, { ...init, signal })
}

export const supabase = createClient<Database>(supabaseUrl ?? 'http://localhost:54321', supabaseKey ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  global: { fetch: fetchWithTimeout },
})

export function clientForAccessToken(accessToken: string) {
  return createClient<Database>(supabaseUrl ?? 'http://localhost:54321', supabaseKey ?? 'missing-key', {
    accessToken: async () => accessToken,
    global: { fetch: fetchWithTimeout },
  })
}
