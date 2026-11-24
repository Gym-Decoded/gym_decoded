import { clientForAccessToken, supabase } from '../../utils/supabase'
import type { Database, Tables, TablesUpdate } from '../../types/database'
import { unwrap } from '../errors'

export type Reminder = Tables<'reminders'>
export type NutritionTarget = Tables<'nutrition_targets'>
export type ShippingAddress = Tables<'shipping_addresses'>
export type ConsentKind = Database['public']['Enums']['consent_kind']
export type ProfileDetailsUpdate = TablesUpdate<'profile_details'>

export async function updateProfileCard(userId: string, patch: { username?: string; display_name?: string }) {
  return unwrap(await supabase.from('profiles').update(patch).eq('id', userId).select().single())
}

export async function saveProfileAvatar(userId: string, image: Blob | null) {
  const prior = unwrap(await supabase.from('profiles').select('avatar_url').eq('id', userId).single()).avatar_url
  const bucket = supabase.storage.from('avatars')
  const extension = image?.type === 'image/webp' ? 'webp' : 'jpg'
  const path = image ? `${userId}/avatar-${crypto.randomUUID()}.${extension}` : null
  if (image && path) {
    unwrap(await bucket.upload(path, image, { contentType: image.type, cacheControl: '300' }))
  }
  const url = path ? bucket.getPublicUrl(path).data.publicUrl : null

  const update = supabase.from('profiles').update({ avatar_url: url }).eq('id', userId)
  // Match the previous URL so another tab's upload cannot be overwritten or cleaned up by this request.
  const condition = prior === null ? update.is('avatar_url', null) : update.eq('avatar_url', prior)
  let result = await condition.select().maybeSingle()
  const rejected = result.status >= 400 && result.status < 500 && result.status !== 408
  if (result.error && !rejected) {
    // A lost response can leave a committed URL. Confirm it before deciding what to clean up.
    const confirmation = await supabase.from('profiles').select().eq('id', userId).maybeSingle()
    if (confirmation.data && confirmation.data.avatar_url === url) result = confirmation
  }
  if (!result.data || result.error) {
    if (path && (!result.error || rejected)) await bucket.remove([path])
    throw result.error ?? new Error('Profile avatar changed concurrently')
  }

  const priorFilename = prior?.split('/').at(-1)
  if (priorFilename && /^avatar-[a-f0-9-]{36}\.(webp|jpg)$/.test(priorFilename)) {
    const priorPath = `${userId}/${priorFilename}`
    if (bucket.getPublicUrl(priorPath).data.publicUrl === prior) await bucket.remove([priorPath])
  }
  return result.data
}

export async function updateProfileDetails(userId: string, patch: ProfileDetailsUpdate) {
  return unwrap(await supabase.from('profile_details').update(patch).eq('user_id', userId).select().single())
}

export async function getCurrentTarget(day: string): Promise<NutritionTarget | null> {
  const row = unwrap(await supabase.rpc('get_nutrition_target', { p_day: day })) as unknown as NutritionTarget | null
  return row?.id ? row : null
}

export interface TargetInput {
  energy_kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  water_ml: number
}

/** A new target applies from `effectiveFrom`; older days keep the target that was valid then (#17). */
export async function saveTarget(userId: string, effectiveFrom: string, input: TargetInput) {
  return unwrap(
    await supabase
      .from('nutrition_targets')
      .upsert({ user_id: userId, effective_from: effectiveFrom, source: 'manual', ...input }, { onConflict: 'user_id,effective_from' })
      .select()
      .single(),
  )
}

export async function suggestTargets() {
  const result = await supabase.rpc('suggest_nutrition_targets')
  // 22023 = sex, age, height or a weight entry is missing; the screens then ask for manual targets.
  if (result.error?.code === '22023') return null
  return unwrap(result) as unknown as {
    energy_kcal: number
    protein_g: number
    carbs_g: number
    fat_g: number
    water_ml?: number
    goal?: 'lose_weight' | 'gain_weight' | 'maintain_weight'
    basis?: { age: number; height_cm: number; weight_kg: number }
    bmr_kcal?: number
    tdee_kcal?: number
  } | null
}

export async function applySuggestedTargets(effectiveFrom: string) {
  return unwrap(await supabase.rpc('apply_suggested_nutrition_targets', { p_effective_from: effectiveFrom }))
}

export async function getConsents() {
  return unwrap(await supabase.from('my_consents').select('*')) ?? []
}

export async function recordConsent(kind: ConsentKind, granted: boolean, source: string, documentVersion?: string | null) {
  unwrap(await supabase.from('consent_events').insert({ kind, granted, source, document_version: documentVersion ?? null }))
}

export async function getReminders(): Promise<Reminder[]> {
  return unwrap(await supabase.from('reminders').select('*').order('id')) ?? []
}

export async function updateReminder(
  id: number,
  patch: Pick<TablesUpdate<'reminders'>, 'enabled' | 'times' | 'weekdays' | 'interval_minutes' | 'window_start' | 'window_end'>,
) {
  return unwrap(await supabase.from('reminders').update(patch).eq('id', id).select().single())
}

export async function getDefaultAddress(): Promise<ShippingAddress | null> {
  return unwrap(
    await supabase.from('shipping_addresses').select('*').order('is_default', { ascending: false }).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
  )
}

export type AddressInput = Pick<ShippingAddress, 'full_name' | 'email' | 'phone' | 'street' | 'city' | 'postal_code' | 'country_code'>

export async function saveAddress(id: number | null, input: AddressInput): Promise<ShippingAddress> {
  if (id) return unwrap(await supabase.from('shipping_addresses').update(input).eq('id', id).select().single())
  return unwrap(await supabase.from('shipping_addresses').insert({ ...input, is_default: true }).select().single())
}

export async function redeemReferralCode(code: string) {
  return unwrap(await supabase.rpc('redeem_referral_code', { p_code: code }))
}

export async function getLegalDocuments() {
  return unwrap(await supabase.from('current_legal_documents').select('*')) ?? []
}

export async function exportMyData(): Promise<unknown> {
  return unwrap(await supabase.rpc('export_my_data'))
}

/** Keep the operation bound to the account that just confirmed its password. */
export async function deleteMyAccount(accessToken: string): Promise<void> {
  const client = clientForAccessToken(accessToken)
  let previousBatch = ''

  while (true) {
    const files = unwrap(await client.rpc('get_my_account_files'))
    if (!files.length) break
    const batch = JSON.stringify(files)
    if (batch === previousBatch) throw { hint: 'storage_not_empty' }
    previousBatch = batch

    const buckets = new Map<string, string[]>()
    for (const { bucket_id, name } of files) {
      const paths = buckets.get(bucket_id)
      if (paths) paths.push(name)
      else buckets.set(bucket_id, [name])
    }
    for (const [bucket, paths] of buckets) {
      unwrap(await client.storage.from(bucket).remove(paths))
    }
  }

  unwrap(await client.rpc('delete_my_account', { p_confirmation: 'SMAZAT' }))
}
