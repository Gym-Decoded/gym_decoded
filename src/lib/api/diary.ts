import { supabase } from '../../utils/supabase'
import type { Database, Tables } from '../../types/database'
import { unwrap } from '../errors'

export type MealType = Database['public']['Enums']['meal_type']
export type FoodKind = Database['public']['Enums']['food_kind']
export type LogSource = Database['public']['Enums']['log_source']
export type Food = Tables<'foods'>
export type FoodPortion = Tables<'food_portions'>
export type WeightEntry = Tables<'weight_entries'>
export type ActivityEntry = Tables<'activity_entries'>
export type Nutrient = Tables<'nutrients'>

export const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']
export const MEAL_NAMES: Record<MealType, string> = {
  breakfast: 'Snídaně',
  lunch: 'Oběd',
  dinner: 'Večeře',
  snack: 'Svačiny',
}

export interface DiaryEntryItem {
  type: 'entry'
  id: number
  food_id: number | null
  name: string
  brand: string | null
  kind: FoodKind
  base_unit: 'g' | 'ml'
  portion_id: number | null
  portion_label: string | null
  quantity: number
  servings: number
  amount: number
  source: LogSource
  counts_as_water: boolean
  water_ml: number
  complete: boolean
  energy_kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

export interface DiaryGroupItem {
  type: 'group'
  id: number
  name: string
  saved_meal_id: number | null
  source: LogSource
  energy_kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  amount: number
  entries: DiaryEntryItem[]
}

export type DiaryItem = DiaryEntryItem | DiaryGroupItem

export interface DiaryTarget {
  energy_kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  sugars_g: number | null
  fiber_g: number | null
  saturated_fat_g: number | null
  salt_g: number | null
  water_ml: number | null
  effective_from: string
}

export interface DiaryDayData {
  day: string
  target: DiaryTarget | null
  totals: {
    entries: number
    incomplete_entries: number
    energy_kcal: number
    protein_g: number
    carbs_g: number
    sugars_g: number
    fat_g: number
    saturated_fat_g: number
    fiber_g: number
    salt_g: number
    nutrients: Record<string, number>
  }
  remaining: { energy_kcal: number; protein_g: number; carbs_g: number; fat_g: number } | null
  meals: Record<MealType, { energy_kcal: number; items: DiaryItem[] }>
  water: { ml: number; target_ml: number }
  activities: { id: number; activity_type: string; duration_minutes: number; energy_kcal: number | null; note: string | null }[]
}

export async function getDiaryDay(day: string): Promise<DiaryDayData> {
  return unwrap(await supabase.rpc('get_diary_day', { p_day: day })) as unknown as DiaryDayData
}

export async function getDiaryCalendar(from: string, to: string) {
  return unwrap(await supabase.rpc('get_diary_calendar', { p_from: from, p_to: to }))
}

export const SEARCH_PAGE = 20

export async function searchFoods(query: string, kind: FoodKind | null, offset: number, signal?: AbortSignal): Promise<Food[]> {
  let request = supabase.rpc('search_foods', { p_query: query, p_kind: kind ?? undefined, p_limit: SEARCH_PAGE, p_offset: offset })
  if (signal) request = request.abortSignal(signal)
  return unwrap(await request) ?? []
}

export type BarcodeFood = Pick<Food, 'id' | 'barcode' | 'name' | 'brand' | 'quantity_text' | 'image_url' | 'owner_id'>

export async function searchFoodsByBarcode(code: string, signal: AbortSignal): Promise<BarcodeFood[]> {
  const codes = [code]
  // UPC-A can be stored as EAN-13 with a leading zero, or the reverse.
  if (code.length === 12) codes.push(`0${code}`)
  if (code.length === 13 && code.startsWith('0')) codes.push(code.slice(1))

  const rows = unwrap(await supabase.from('foods')
    .select('id, barcode, name, brand, quantity_text, image_url, owner_id')
    .in('barcode', codes)
    .is('retired_at', null)
    .order('popularity', { ascending: false })
    .order('id')
    .abortSignal(signal)) ?? []

  // Keep the same priorities as the catalogue's single-result barcode lookup.
  return rows.sort((a, b) =>
    Number(b.owner_id != null) - Number(a.owner_id != null) || Number(b.barcode === code) - Number(a.barcode === code),
  )
}

export async function getFood(id: number): Promise<(Food & { food_portions: FoodPortion[] }) | null> {
  return unwrap(await supabase.from('foods').select('*, food_portions(*)').eq('id', id).maybeSingle())
}

export async function getFoodImages(foodIds: (number | null)[]): Promise<Map<number, string>> {
  const ids = [...new Set(foodIds.filter((id) => id != null))]
  if (!ids.length) return new Map()

  const rows = unwrap(await supabase.from('foods').select('id, image_url').in('id', ids))
  const images = new Map<number, string>()
  for (const { id, image_url } of rows) {
    if (image_url) images.set(id, image_url)
  }
  return images
}

export async function getNutrients(): Promise<Nutrient[]> {
  return unwrap(await supabase.from('nutrients').select('*').order('sort'))
}

export async function getFrequentFoods(kind: FoodKind | null) {
  return unwrap(await supabase.rpc('get_frequent_foods', { p_kind: kind ?? undefined, p_limit: 8 })) ?? []
}

export interface LogFoodInput {
  foodId: number
  meal: MealType
  quantity: number
  servings: number
  portionId: number | null
  days: string[]
  source?: LogSource
}

export async function logFood(requestId: string, input: LogFoodInput) {
  return unwrap(
    await supabase.rpc('log_food', {
      p_food_id: input.foodId,
      p_meal: input.meal,
      p_quantity: input.quantity,
      p_servings: input.servings,
      p_portion_id: input.portionId ?? undefined,
      p_days: input.days,
      p_source: input.source ?? 'manual',
      p_client_request_id: requestId,
    }),
  )
}

export interface LogWaterInput {
  day: string
  meal: MealType
  quantity: number
}

export async function logWater(requestId: string, input: LogWaterInput) {
  const water = unwrap(await supabase.from('foods').select('id').eq('source', 'system').eq('source_ref', 'water').single())
  return logFood(requestId, {
    foodId: water.id,
    meal: input.meal,
    quantity: input.quantity,
    servings: 1,
    portionId: null,
    days: [input.day],
  })
}

export async function getEntry(id: number) {
  return unwrap(await supabase.from('food_log_entries').select('*, foods(image_url)').eq('id', id).maybeSingle())
}

export async function updateEntry(id: number, patch: { quantity?: number; servings?: number; meal?: MealType; logged_on?: string }) {
  return unwrap(await supabase.from('food_log_entries').update(patch).eq('id', id).select().single())
}

export async function deleteEntry(id: number): Promise<void> {
  unwrap(await supabase.from('food_log_entries').delete().eq('id', id))
}

export async function deleteGroup(id: number): Promise<void> {
  unwrap(await supabase.from('food_log_groups').delete().eq('id', id))
}

// Custom foods (#13) ---------------------------------------------------------

export interface CustomFoodInput {
  name: string
  brand: string | null
  kind: FoodKind
  base_unit: 'g' | 'ml'
  barcode: string | null
  nutrients: Record<string, number>
}

export async function createCustomFood(requestId: string, input: CustomFoodInput): Promise<Food> {
  const result = await supabase
    .from('foods')
    .insert({ ...input, client_request_id: requestId })
    .select()
    .single()
  if (result.error?.code === '23505') {
    return unwrap(await supabase.from('foods').select('*').eq('client_request_id', requestId).single())
  }
  return unwrap(result)
}

export async function updateCustomFood(id: number, input: CustomFoodInput): Promise<Food> {
  return unwrap(await supabase.from('foods').update(input).eq('id', id).select().single())
}

export async function deleteCustomFood(id: number): Promise<void> {
  unwrap(await supabase.from('foods').delete().eq('id', id))
}

export async function listMyFoods(userId: string): Promise<Food[]> {
  return unwrap(await supabase.from('foods').select('*').eq('owner_id', userId).order('name'))
}

// Weight (#16, #23) ------------------------------------------------------------

export const WEIGHT_PAGE = 10

export async function listWeights(page: number, from: string | null = null) {
  const start = (page - 1) * WEIGHT_PAGE
  let request = supabase
    .from('weight_entries')
    .select('*', { count: 'exact' })
    .order('measured_on', { ascending: false })
    .order('measured_at', { ascending: false })
    .order('id', { ascending: false })
  if (from) request = request.gte('measured_on', from)
  const { data, error, count } = await request.range(start, start + WEIGHT_PAGE - 1)
  if (error) throw error
  return { rows: data ?? [], total: count ?? 0 }
}

export async function addWeight(requestId: string, measuredOn: string, weightKg: number): Promise<WeightEntry> {
  const result = await supabase
    .from('weight_entries')
    .insert({ measured_on: measuredOn, weight_kg: weightKg, client_request_id: requestId })
    .select()
    .single()
  if (result.error?.code === '23505') {
    return unwrap(await supabase.from('weight_entries').select('*').eq('client_request_id', requestId).single())
  }
  return unwrap(result)
}

export async function updateWeight(id: number, measuredOn: string, weightKg: number) {
  return unwrap(await supabase.from('weight_entries').update({ measured_on: measuredOn, weight_kg: weightKg }).eq('id', id).select().single())
}

export async function deleteWeight(id: number): Promise<void> {
  unwrap(await supabase.from('weight_entries').delete().eq('id', id))
}

export async function getWeightSeries(from: string | null, to: string | null) {
  return unwrap(await supabase.rpc('get_weight_series', { p_from: from ?? undefined, p_to: to ?? undefined })) ?? []
}

// Activity (#22) ---------------------------------------------------------------

export interface ActivityInput {
  logged_on: string
  activity_type: string
  duration_minutes: number
  energy_kcal: number | null
  note: string | null
}

export async function getActivity(id: number) {
  return unwrap(await supabase.from('activity_entries').select('*').eq('id', id).maybeSingle())
}

export async function saveActivity(requestId: string, id: number | null, input: ActivityInput): Promise<ActivityEntry> {
  if (id) return unwrap(await supabase.from('activity_entries').update(input).eq('id', id).select().single())
  const result = await supabase.from('activity_entries').insert({ ...input, client_request_id: requestId }).select().single()
  if (result.error?.code === '23505') {
    return unwrap(await supabase.from('activity_entries').select('*').eq('client_request_id', requestId).single())
  }
  return unwrap(result)
}

export async function deleteActivity(id: number): Promise<void> {
  unwrap(await supabase.from('activity_entries').delete().eq('id', id))
}

// Statistics (#24) ---------------------------------------------------------------

export async function getNutritionStats(from: string, to: string) {
  return unwrap(await supabase.rpc('get_nutrition_stats', { p_from: from, p_to: to })) ?? []
}

/** Nutrient values for an amount of a catalogue food (stored per 100 g/ml). Unknown stays null. */
export function scaleNutrient(per100: Record<string, number> | null | undefined, code: string, amount: number): number | null {
  const value = per100?.[code]
  return typeof value === 'number' ? (value * amount) / 100 : null
}
