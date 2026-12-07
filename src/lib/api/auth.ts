import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../utils/supabase'
import { unwrap } from '../errors'

const appUrl = (path: string) => `${window.location.origin}${path}`

export async function signIn(email: string, password: string): Promise<void> {
  unwrap(await supabase.auth.signInWithPassword({ email, password }))
}

/**
 * Re-checks the password of the signed-in account. Any failure, including a network error,
 * resolves to null so screens can answer with a single "wrong password" message.
 */
export async function verifyPassword(email: string, password: string): Promise<Session | null> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  return error ? null : data.session
}

/** Resolves to the new session, or null when the address still has to be confirmed. */
export async function signUp(email: string, password: string, confirmPath: string): Promise<Session | null> {
  return unwrap(await supabase.auth.signUp({ email, password, options: { emailRedirectTo: appUrl(confirmPath) } })).session
}

export async function verifySignupCode(email: string, token: string): Promise<void> {
  unwrap(await supabase.auth.verifyOtp({ email, token, type: 'email' }))
}

export async function resendSignupCode(email: string, confirmPath: string): Promise<void> {
  unwrap(await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: appUrl(confirmPath) } }))
}

export async function requestPasswordReset(email: string, resetPath: string): Promise<void> {
  unwrap(await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl(resetPath) }))
}

/** `nonce` is the reauthentication code, needed when the server asks for one. */
export async function updatePassword(password: string, nonce?: string): Promise<void> {
  unwrap(await supabase.auth.updateUser({ password, ...(nonce !== undefined ? { nonce } : {}) }))
}

export async function reauthenticate(): Promise<void> {
  unwrap(await supabase.auth.reauthenticate())
}

export async function requestEmailChange(email: string, confirmPath: string): Promise<void> {
  unwrap(await supabase.auth.updateUser({ email }, { emailRedirectTo: appUrl(confirmPath) }))
}

/** Revokes the sessions on every device; the local session is ended by `signOut` from lib/session. */
export async function revokeAllSessions(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'global' })
  if (error) throw error
}
