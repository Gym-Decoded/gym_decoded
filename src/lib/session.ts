import { computed, ref, shallowRef } from 'vue'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { supabase } from '../utils/supabase'
import { getProfileRows, redeemReferralCode, saveProfile, type Profile, type ProfileDetails, type ProfilePatch, type ProfileRows } from './api/settings'
import { todayIn } from './dates'
import { clearUserStorage } from './storage'

export type { Profile, ProfileDetails }

export interface ActivitySummary {
  today: string
  current_streak: number
  longest_streak: number
  last_7_days: { day: string; active: boolean }[]
}

const session = shallowRef<Session | null>(null)
const profile = ref<Profile | null>(null)
const details = ref<ProfileDetails | null>(null)
const profileUserId = ref<string | null>(null)
const activity = ref<ActivitySummary | null>(null)
const lastEvent = ref<AuthChangeEvent | null>(null)
const resetListeners = new Set<() => void>()
const signOutListeners = new Set<() => Promise<void>>()

let initPromise: Promise<void> | null = null
let profilePromise: Promise<void> | null = null

function resetUserState(previousUserId?: string) {
  profile.value = null
  details.value = null
  profileUserId.value = null
  activity.value = null
  profilePromise = null
  clearUserStorage(previousUserId)
  resetListeners.forEach((listener) => listener())
}

/** Register a cache that must be dropped when the account changes or signs out. */
export function onUserReset(listener: () => void): () => void {
  resetListeners.add(listener)
  return () => resetListeners.delete(listener)
}

/** Register writes that must still reach the server with the user's token when they sign out. */
export function onBeforeSignOut(listener: () => Promise<void>): () => void {
  signOutListeners.add(listener)
  return () => signOutListeners.delete(listener)
}

export function initSession(): Promise<void> {
  initPromise ??= (async () => {
    const { data } = await supabase.auth.getSession()
    session.value = data.session
    supabase.auth.onAuthStateChange((event, next) => {
      const previousId = session.value?.user.id
      lastEvent.value = event
      session.value = next
      if (event === 'SIGNED_OUT' || (previousId && next?.user.id !== previousId)) resetUserState(previousId)
    })
    // The session cookie is shared with the store; a sign-in or sign-out made there reloads the app with that account.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return
      void supabase.auth.getSession().then(({ data: current }) => {
        if ((current.session?.user.id ?? null) !== (session.value?.user.id ?? null)) window.location.reload()
      })
    })
  })()
  return initPromise
}

export async function loadProfile(force = false): Promise<void> {
  const userId = session.value?.user.id
  if (!userId) return
  if (!force && profileUserId.value === userId && profile.value) return
  if (!force && profilePromise) return profilePromise
  profilePromise = (async () => {
    const rows = await getProfileRows(userId)
    if (session.value?.user.id !== userId) return
    profile.value = rows.profile
    details.value = rows.details
    profileUserId.value = userId
  })()
  try {
    await profilePromise
  } finally {
    profilePromise = null
  }
}

/**
 * Runs a write that returns updated profile rows and stores them, unless the account changed meanwhile.
 * Screens write the profile only through this, so the cached rows always match the server.
 */
export async function applyProfileWrite(write: () => Promise<Partial<ProfileRows>>): Promise<void> {
  const userId = session.value?.user.id
  if (!userId) return
  const rows = await write()
  if (session.value?.user.id !== userId) return
  if (rows.profile) profile.value = rows.profile
  if (rows.details) details.value = rows.details
}

export function updateProfile(patch: ProfilePatch): Promise<void> {
  return applyProfileWrite(() => saveProfile(patch))
}

/** Redeems a referral code; a lost response counts as applied when the profile already shows that code. */
export async function redeemReferral(code: string): Promise<boolean> {
  const applied = await redeemReferralCode(code).catch(async (cause: unknown) => {
    await loadProfile(true)
    if (details.value?.referral_code !== code.trim().toUpperCase()) throw cause
    return true
  })
  if (applied) await loadProfile(true)
  return Boolean(applied)
}

/** Marks today as an active login day once per app start and day (#26). */
export async function recordActivity(): Promise<ActivitySummary | null> {
  if (!session.value) return null
  const tz = details.value?.timezone ?? browserTimeZone()
  if (activity.value && activity.value.today === todayIn(tz)) return activity.value
  const { data, error } = await supabase.rpc('record_activity')
  if (error) throw error
  activity.value = data
  return activity.value
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Prague'
}

export async function signOut(): Promise<void> {
  const previousId = session.value?.user.id
  await Promise.allSettled([...signOutListeners].map((listener) => listener()))
  await supabase.auth.signOut({ scope: 'local' })
  session.value = null
  resetUserState(previousId)
}

export function useSession() {
  const timeZone = computed(() => details.value?.timezone ?? browserTimeZone())
  return {
    session,
    user: computed(() => session.value?.user ?? null),
    userId: computed(() => session.value?.user.id ?? null),
    profile,
    details,
    activity,
    lastEvent,
    timeZone,
    onboarded: computed(() => Boolean(details.value?.onboarding_completed_at)),
    today: () => todayIn(timeZone.value),
  }
}
