import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { getSessionStorageKey, supabaseKey, supabaseUrl } from './supabase-config'

export { supabaseConfigured } from './supabase-config'

const REQUEST_TIMEOUT_MS = 15_000

/** Every API call gets a timeout so a hanging VPS never leaves the UI spinning forever. */
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
  return fetch(input, { ...init, signal })
}

export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: getSessionStorageKey() },
  global: { fetch: fetchWithTimeout },
})

export function clientForAccessToken(accessToken: string) {
  return createClient<Database>(supabaseUrl, supabaseKey, {
    accessToken: async () => accessToken,
    global: { fetch: fetchWithTimeout },
  })
}
