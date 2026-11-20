import { computed, ref, shallowRef } from 'vue'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { supabase } from '../utils/supabase'
import type { Tables } from '../types/database'
import { todayIn } from './dates'
import { clearUserStorage } from './storage'

export type Profile = Tables<'profiles'>
export type ProfileDetails = Tables<'profile_details'>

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
  })()
  return initPromise
}

export async function loadProfile(force = false): Promise<void> {
  const userId = session.value?.user.id
  if (!userId) return
  if (!force && profileUserId.value === userId && profile.value) return
  if (!force && profilePromise) return profilePromise
  profilePromise = (async () => {
    const [p, d] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('profile_details').select('*').eq('user_id', userId).maybeSingle(),
    ])
    if (p.error) throw p.error
    if (d.error) throw d.error
    if (session.value?.user.id !== userId) return
    profile.value = p.data
    details.value = d.data
    profileUserId.value = userId
  })()
  try {
    await profilePromise
  } finally {
    profilePromise = null
  }
}

/** Marks today as an active login day once per app start and day (#26). */
export async function recordActivity(): Promise<ActivitySummary | null> {
  if (!session.value) return null
  const tz = details.value?.timezone ?? browserTimeZone()
  if (activity.value && activity.value.today === todayIn(tz)) return activity.value
  const { data, error } = await supabase.rpc('record_activity')
  if (error) throw error
  activity.value = data as unknown as ActivitySummary
  return activity.value
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Prague'
}

export async function signOut(): Promise<void> {
  const previousId = session.value?.user.id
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
