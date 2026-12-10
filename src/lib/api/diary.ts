import { supabase, type Client } from '../../utils/supabase'
import type { Database, Tables } from '../../types/database'
import { unwrap } from '../errors'
import { insertOnce } from './writes'
import type { MealType } from '../nutrition'

export type FoodKind = Database['public']['Enums']['food_kind']
export type LogSource = Database['public']['Enums']['log_source']
export type Food = Tables<'foods'>
export type FoodPortion = Tables<'food_portions'>
export type WeightEntry = Tables<'weight_entries'>
export type ActivityEntry = Tables<'activity_entries'>
export type Nutrient = Tables<'nutrients'>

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

export const SEARCH_PAGE = 20
export const WEIGHT_PAGE = 10

export type BarcodeFood = Pick<Food, 'id' | 'barcode' | 'name' | 'brand' | 'quantity_text' | 'image_url' | 'owner_id'>

export interface LogFoodInput {
  foodId: number
  meal: MealType
  quantity: number
  servings: number
  portionId: number | null
  days: string[]
  source?: LogSource
}

export interface LogWaterInput {
  day: string
  meal: MealType
  quantity: number
}

export interface BatchFoodInput {
  foodId: number
  quantity: number
  servings: number
}

// Custom foods (#13)
export interface CustomFoodInput {
  name: string
  brand: string | null
  kind: FoodKind
  base_unit: 'g' | 'ml'
  barcode: string | null
  nutrients: Record<string, number>
}

// Activity (#22)
export interface ActivityInput {
  logged_on: string
  activity_type: string
  duration_minutes: number
  energy_kcal: number | null
  note: string | null
}

/** Diary, catalogue, custom foods, weight, activity and nutrition statistics for the user signed in on `client`. */
export function createDiaryApi(client: Client) {
  async function getDiaryDay(day: string): Promise<DiaryDayData> {
    return unwrap(await client.rpc('get_diary_day', { p_day: day }))
  }

  async function getDiaryCalendar(from: string, to: string) {
    return unwrap(await client.rpc('get_diary_calendar', { p_from: from, p_to: to }))
  }

  async function searchFoods(query: string, kind: FoodKind | null, offset: number, signal?: AbortSignal): Promise<Food[]> {
    let request = client.rpc('search_foods', { p_query: query, p_kind: kind ?? undefined, p_limit: SEARCH_PAGE, p_offset: offset })
    if (signal) request = request.abortSignal(signal)
    return unwrap(await request)
  }

  async function searchFoodsByBarcode(code: string, signal?: AbortSignal): Promise<BarcodeFood[]> {
    const codes = [code]
    // UPC-A can be stored as EAN-13 with a leading zero, or the reverse.
    if (code.length === 12) codes.push(`0${code}`)
    if (code.length === 13 && code.startsWith('0')) codes.push(code.slice(1))

    let request = client.from('foods')
      .select('id, barcode, name, brand, quantity_text, image_url, owner_id')
      .in('barcode', codes)
      .is('retired_at', null)
      .order('popularity', { ascending: false })
      .order('id')
    if (signal) request = request.abortSignal(signal)
    const rows = unwrap(await request)

    // Keep the same priorities as the catalogue's single-result barcode lookup.
    return rows.sort((a, b) =>
      Number(b.owner_id != null) - Number(a.owner_id != null) || Number(b.barcode === code) - Number(a.barcode === code),
    )
  }

  async function getFood(id: number): Promise<(Food & { food_portions: FoodPortion[] }) | null> {
    return unwrap(await client.from('foods').select('*, food_portions(*)').eq('id', id).maybeSingle())
  }

  async function getFoodImages(foodIds: (number | null)[]): Promise<Map<number, string>> {
    const ids = [...new Set(foodIds.filter((id) => id != null))]
    if (!ids.length) return new Map()

    const rows = unwrap(await client.from('foods').select('id, image_url').in('id', ids))
    const images = new Map<number, string>()
    for (const { id, image_url } of rows) {
      if (image_url) images.set(id, image_url)
    }
    return images
  }

  async function getRecipeEntryPhotos(day: string) {
    const rows = unwrap(await client.from('food_log_entries').select('id, recipe_photo_data')
      .eq('logged_on', day).eq('source', 'recipe').not('recipe_photo_data', 'is', null))
    return new Map(rows.map(({ id, recipe_photo_data }) => [id, recipe_photo_data]))
  }

  async function getNutrients(): Promise<Nutrient[]> {
    return unwrap(await client.from('nutrients').select('*').order('sort'))
  }

  async function getFrequentFoods(kind: FoodKind | null) {
    return unwrap(await client.rpc('get_frequent_foods', { p_kind: kind ?? undefined, p_limit: 8 }))
  }

  async function listSavedMeals() {
    return unwrap(await client.from('saved_meals')
      .select('id, name, saved_meal_items(id)')
      .order('last_logged_at', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false }))
  }

  async function saveDiaryMeal(requestId: string, name: string, day: string, meal: MealType, entryIds: number[]) {
    return unwrap(await client.rpc('save_diary_meal', {
      p_name: name, p_day: day, p_meal: meal, p_entry_ids: entryIds, p_client_request_id: requestId,
    }))
  }

  async function logSavedMeal(requestId: string, id: number, day: string, meal: MealType) {
    return unwrap(await client.rpc('log_saved_meal', {
      p_saved_meal_id: id, p_days: [day], p_meal: meal, p_client_request_id: requestId,
    }))
  }

  async function copyPreviousDiaryMeal(requestId: string, day: string, meal: MealType, name: string) {
    return unwrap(await client.rpc('copy_previous_diary_meal', {
      p_day: day, p_meal: meal, p_name: name, p_client_request_id: requestId,
    }))
  }

  async function logFood(requestId: string, input: LogFoodInput) {
    return unwrap(
      await client.rpc('log_food', {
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

  async function logFoodBatch(requestId: string, day: string, meal: MealType, items: BatchFoodInput[]) {
    return unwrap(await client.rpc('log_food_batch', {
      p_day: day, p_meal: meal, p_items: items.map(({ foodId, quantity, servings }) => ({ food_id: foodId, quantity, servings })),
      p_client_request_id: requestId,
    }))
  }

  async function logQuickNutrition(requestId: string, day: string, meal: MealType, nutrients: Record<string, number>) {
    return insertOnce<{ id: number }>(
      client.from('food_log_entries').insert({
        logged_on: day, meal, nutrients, name: 'Rychlý zápis', source: 'quick_add', quantity: 1, client_request_id: requestId,
      }).select('id').single(),
      () => client.from('food_log_entries').select('id').eq('client_request_id', requestId).eq('logged_on', day).single(),
    )
  }

  async function updateQuickNutrition(id: number, day: string, meal: MealType, nutrients: Record<string, number>) {
    return unwrap(await client.rpc('update_quick_nutrition_entry', {
      p_entry_id: id, p_day: day, p_meal: meal, p_nutrients: nutrients,
    }))
  }

  async function logWater(requestId: string, input: LogWaterInput) {
    const water = unwrap(await client.from('foods').select('id').eq('source', 'system').eq('source_ref', 'water').single())
    return logFood(requestId, {
      foodId: water.id,
      meal: input.meal,
      quantity: input.quantity,
      servings: 1,
      portionId: null,
      days: [input.day],
    })
  }

  async function getEntry(id: number) {
    return unwrap(await client.from('food_log_entries').select('*, foods(image_url)').eq('id', id).maybeSingle())
  }

  async function updateEntry(id: number, patch: { quantity?: number; servings?: number; meal?: MealType; logged_on?: string }) {
    return unwrap(await client.from('food_log_entries').update(patch).eq('id', id).select().single())
  }

  async function deleteEntry(id: number): Promise<void> {
    unwrap(await client.from('food_log_entries').delete().eq('id', id))
  }

  async function deleteGroup(id: number): Promise<void> {
    unwrap(await client.from('food_log_groups').delete().eq('id', id))
  }

  async function createCustomFood(requestId: string, input: CustomFoodInput): Promise<Food> {
    return insertOnce(
      client.from('foods').insert({ ...input, client_request_id: requestId }).select().single(),
      () => client.from('foods').select('*').eq('client_request_id', requestId).single(),
    )
  }

  async function updateCustomFood(id: number, input: CustomFoodInput): Promise<Food> {
    return unwrap(await client.from('foods').update(input).eq('id', id).select().single())
  }

  async function deleteCustomFood(id: number): Promise<void> {
    unwrap(await client.from('foods').delete().eq('id', id))
  }

  async function listMyFoods(userId: string): Promise<Food[]> {
    return unwrap(await client.from('foods').select('*').eq('owner_id', userId).order('name'))
  }

  async function listWeights(page: number, from: string | null = null) {
    const start = (page - 1) * WEIGHT_PAGE
    let request = client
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

  async function addWeight(requestId: string, measuredOn: string, weightKg: number): Promise<WeightEntry> {
    return insertOnce(
      client.from('weight_entries').insert({ measured_on: measuredOn, weight_kg: weightKg, client_request_id: requestId }).select().single(),
      () => client.from('weight_entries').select('*').eq('client_request_id', requestId).single(),
    )
  }

  async function updateWeight(id: number, measuredOn: string, weightKg: number) {
    return unwrap(await client.from('weight_entries').update({ measured_on: measuredOn, weight_kg: weightKg }).eq('id', id).select().single())
  }

  async function deleteWeight(id: number): Promise<void> {
    unwrap(await client.from('weight_entries').delete().eq('id', id))
  }

  async function getWeightSeries(from: string | null, to: string | null) {
    return unwrap(await client.rpc('get_weight_series', { p_from: from ?? undefined, p_to: to ?? undefined }))
  }

  async function getActivity(id: number) {
    return unwrap(await client.from('activity_entries').select('*').eq('id', id).maybeSingle())
  }

  async function saveActivity(requestId: string, id: number | null, input: ActivityInput): Promise<ActivityEntry> {
    if (id) return unwrap(await client.from('activity_entries').update(input).eq('id', id).select().single())
    return insertOnce(
      client.from('activity_entries').insert({ ...input, client_request_id: requestId }).select().single(),
      () => client.from('activity_entries').select('*').eq('client_request_id', requestId).single(),
    )
  }

  async function deleteActivity(id: number): Promise<void> {
    unwrap(await client.from('activity_entries').delete().eq('id', id))
  }

  // Statistics (#24)
  async function getNutritionStats(from: string, to: string) {
    return unwrap(await client.rpc('get_nutrition_stats', { p_from: from, p_to: to }))
  }

  return {
    getDiaryDay,
    getDiaryCalendar,
    searchFoods,
    searchFoodsByBarcode,
    getFood,
    getFoodImages,
    getRecipeEntryPhotos,
    getNutrients,
    getFrequentFoods,
    listSavedMeals,
    saveDiaryMeal,
    logSavedMeal,
    copyPreviousDiaryMeal,
    logFood,
    logFoodBatch,
    logQuickNutrition,
    updateQuickNutrition,
    logWater,
    getEntry,
    updateEntry,
    deleteEntry,
    deleteGroup,
    createCustomFood,
    updateCustomFood,
    deleteCustomFood,
    listMyFoods,
    listWeights,
    addWeight,
    updateWeight,
    deleteWeight,
    getWeightSeries,
    getActivity,
    saveActivity,
    deleteActivity,
    getNutritionStats,
  }
}

export const {
  getDiaryDay,
  getDiaryCalendar,
  searchFoods,
  searchFoodsByBarcode,
  getFood,
  getFoodImages,
  getRecipeEntryPhotos,
  getNutrients,
  getFrequentFoods,
  listSavedMeals,
  saveDiaryMeal,
  logSavedMeal,
  copyPreviousDiaryMeal,
  logFood,
  logFoodBatch,
  logQuickNutrition,
  updateQuickNutrition,
  logWater,
  getEntry,
  updateEntry,
  deleteEntry,
  deleteGroup,
  createCustomFood,
  updateCustomFood,
  deleteCustomFood,
  listMyFoods,
  listWeights,
  addWeight,
  updateWeight,
  deleteWeight,
  getWeightSeries,
  getActivity,
  saveActivity,
  deleteActivity,
  getNutritionStats,
} = createDiaryApi(supabase)
