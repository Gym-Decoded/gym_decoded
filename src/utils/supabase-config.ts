import { createSharedAuthStorage } from './auth-storage'

const configuredUrl = import.meta.env.VITE_SUPABASE_URL
const configuredKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseUrl = configuredUrl ?? 'http://localhost:54321'
export const supabaseKey = configuredKey ?? 'missing-key'
export const supabaseConfigured = Boolean(configuredUrl && configuredKey)

// Match the SDK's default so sessions saved by earlier builds still work; the store uses the same key.
export function getSessionStorageKey() {
  return `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`
}

/** The session cookie is shared with store.gymdecoded.com through the parent domain (VITE_AUTH_COOKIE_DOMAIN). */
export const authStorage = createSharedAuthStorage({ domain: import.meta.env.VITE_AUTH_COOKIE_DOMAIN as string | undefined })
