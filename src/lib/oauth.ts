import { supabase } from '../utils/supabase'
import { APPLE_AUTH_ENABLED, GOOGLE_AUTH_ENABLED } from './config'

export type OAuthProvider = 'google' | 'apple'

/** Providers the owner has configured in Supabase Auth (#6); the rest stay hidden. */
export const OAUTH_PROVIDERS: { id: OAuthProvider; label: string }[] = [
  ...(GOOGLE_AUTH_ENABLED ? [{ id: 'google' as const, label: 'Pokračovat s Google' }] : []),
  ...(APPLE_AUTH_ENABLED ? [{ id: 'apple' as const, label: 'Pokračovat s Apple' }] : []),
]

/** Starts the provider redirect; returns only when it could not start. */
export async function signInWithProvider(provider: OAuthProvider, redirectPath: string) {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}${redirectPath}` },
  })
  if (error) throw error
}
