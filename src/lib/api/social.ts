import { supabase } from '../../utils/supabase'
import type { Tables } from '../../types/database'
import { unwrap } from '../errors'

export type SharingSettings = Tables<'sharing_settings'>
export type SharingSettingsPatch = Partial<Pick<SharingSettings, 'share_weight' | 'share_energy' | 'share_macros' | 'share_streak' | 'share_achievements'>>

export interface ProfileCard {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  relationship: 'self' | 'friend' | 'request_sent' | 'request_received' | 'none'
  request_id: number | null
}

export interface FriendRequestItem {
  request_id: number
  created_at: string
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
}

export interface SharedAchievement {
  id: string
  tier: number
}

export interface SharedSnapshot {
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  friends_since?: string
  shares: { weight: boolean; energy: boolean; macros: boolean; streak: boolean }
  weight?: { weight_kg: number; measured_on: string; change_30d_kg: number | null } | null
  energy?: { day: string; energy_kcal: number; target_kcal: number | null }
  macros?: {
    day: string
    protein_g: number
    carbs_g: number
    fat_g: number
    target_protein_g: number | null
    target_carbs_g: number | null
    target_fat_g: number | null
  }
  streak?: { current: number; longest: number }
  achievements?: SharedAchievement[]
}

export async function searchProfiles(query: string, signal?: AbortSignal): Promise<ProfileCard[]> {
  let request = supabase.rpc('search_profiles', { p_query: query, p_limit: 20 })
  if (signal) request = request.abortSignal(signal)
  return unwrap(await request) as ProfileCard[]
}

export async function getProfileByInviteCode(code: string, signal: AbortSignal): Promise<ProfileCard | null> {
  const rows = unwrap(await supabase.rpc('get_profile_by_invite_code', { p_invite_code: code }).abortSignal(signal))
  return (rows[0] as ProfileCard | undefined) ?? null
}

export async function sendFriendRequest(userId: string) {
  return unwrap(await supabase.rpc('send_friend_request', { p_user_id: userId }))
}

/** An automatic invite action creates a pending request. A concurrent request for the pair keeps its existing state. */
export async function sendInviteFriendRequest(userId: string) {
  const { error } = await supabase.from('friend_requests').insert({ addressee_id: userId })
  if (error && error.code !== '23505') throw error
}

export async function respondFriendRequest(requestId: number, accept: boolean) {
  return unwrap(await supabase.rpc('respond_friend_request', { p_request_id: requestId, p_accept: accept }))
}

export async function cancelFriendRequest(requestId: number) {
  return unwrap(await supabase.rpc('cancel_friend_request', { p_request_id: requestId }))
}

export async function removeFriend(userId: string): Promise<boolean> {
  return unwrap(await supabase.rpc('remove_friend', { p_user_id: userId }))
}

export async function getFriendRequests(): Promise<{ received: FriendRequestItem[]; sent: FriendRequestItem[] }> {
  return unwrap(await supabase.rpc('get_friend_requests'))
}

export async function getFriends(): Promise<SharedSnapshot[]> {
  return (unwrap(await supabase.rpc('get_friends'))) ?? []
}

export async function getFriendSnapshot(userId: string): Promise<SharedSnapshot | null> {
  return unwrap(await supabase.rpc('get_friend_snapshot', { p_user_id: userId }))
}

export async function getMyAchievements() {
  return unwrap(await supabase.rpc('get_my_achievements'))
}

export async function previewMySharing(): Promise<SharedSnapshot | null> {
  return unwrap(await supabase.rpc('preview_my_sharing'))
}

export async function getSharingSettings(userId: string): Promise<SharingSettings | null> {
  return unwrap(await supabase.from('sharing_settings').select('*').eq('user_id', userId).maybeSingle())
}

export async function updateSharingSettings(
  userId: string,
  patch: SharingSettingsPatch,
) {
  return unwrap(await supabase.from('sharing_settings').update(patch).eq('user_id', userId).select().single())
}

export async function getActivityDays(from: string, to: string): Promise<string[]> {
  const rows = unwrap(await supabase.from('activity_days').select('day').gte('day', from).lte('day', to))
  return rows.map((r) => r.day)
}
