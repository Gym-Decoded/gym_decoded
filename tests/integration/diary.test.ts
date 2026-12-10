import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDiaryApi } from '../../src/lib/api/diary'
import { createRecipesApi, type RecipeInput } from '../../src/lib/api/recipes'
import { createUser, deleteUser, must, sql, type TestUser } from './env'

// #11, #12, #13, #15, #16, #17, #22, #31 against the persisted data model.
// Behaviour goes through the app's Diary module; access rules are checked with raw requests, as any non-app client would send them.
describe('diary, hydration, weight and targets', () => {
  let user: TestUser
  let stranger: TestUser
  let api: ReturnType<typeof createDiaryApi>
  let food: { id: number; kcal: number }
  let juice: { id: number }
  const day = '2026-11-18'

  beforeAll(async () => {
    ;[user, stranger] = await Promise.all([createUser('diary'), createUser('diary-stranger')])
    api = createDiaryApi(user.client)
    const [off] = await sql<{ id: number; kcal: number }>(
      `select id, (nutrients ->> 'energy-kcal')::numeric as kcal from public.foods
       where source = 'off' and kind = 'food' and base_unit = 'g' and (nutrients ->> 'energy-kcal')::numeric > 50 and retired_at is null
       order by id limit 1`,
    )
    food = { id: Number(off!.id), kcal: Number(off!.kcal) }
    const [j] = await sql<{ id: number }>(
      `select id from public.foods where kind = 'drink' and base_unit = 'g' and owner_id is null and retired_at is null order by id limit 1`,
    )
    juice = { id: Number(j?.id ?? 0) }
  })

  afterAll(async () => {
    await Promise.all([deleteUser(user), deleteUser(stranger)])
  })

  it('logs a food once even when the request is retried', async () => {
    const requestId = randomUUID()
    const input = { foodId: food.id, meal: 'lunch' as const, quantity: 150, servings: 2, portionId: null, days: [day] }
    const first = await api.logFood(requestId, input)
    const retry = await api.logFood(requestId, input)
    expect(retry.map((e) => e.id)).toEqual(first.map((e) => e.id))

    const d = await api.getDiaryDay(day)
    expect(d.totals.entries).toBe(1)
    expect(d.meals.lunch.items).toHaveLength(1)
    expect(d.totals.energy_kcal).toBeCloseTo((food.kcal * 300) / 100, 0)
  })

  it('stores private recipe snapshots and logs fractional portions without changing diary history', async () => {
    const recipes = createRecipesApi(user.client)
    const other = createRecipesApi(stranger.client)
    const otherDiary = createDiaryApi(stranger.client)
    const request = randomUUID()
    const input: RecipeInput = {
      name: 'Snídaňová miska', servings: 2, source_url: null, instructions: null,
      ingredients: [
        { food_id: food.id, name: 'Vločky', unit: 'g', quantity: 150, nutrients: { 'energy-kcal': 400, proteins: 10, fat: 5 } },
        { food_id: juice.id, name: 'Džus', unit: 'ml', quantity: 200, nutrients: { 'energy-kcal': 50, proteins: 1 } },
      ],
    }
    const [saved, retry] = await Promise.all([recipes.saveRecipe(request, null, input), recipes.saveRecipe(request, null, input)])
    expect(retry).toEqual(saved)
    expect((await recipes.getRecipe(saved.id))?.nutrients_per_serving).toEqual({ 'energy-kcal': 350, proteins: 8.5 })
    expect((await recipes.getRecipe(saved.id))?.photo_data).toBeNull()
    const photo = 'data:image/webp;base64,UklGRg=='
    await recipes.saveRecipe(randomUUID(), saved.id, { ...input, photo_data: photo })
    expect((await recipes.listRecipes()).rows).toMatchObject([{ id: saved.id, photo_data: photo }])
    expect((await other.listRecipes()).rows).toEqual([])
    expect(await other.getRecipe(saved.id)).toBeNull()
    await expect(recipes.saveRecipe(randomUUID(), saved.id, { ...input, photo_data: 'data:image/webp;base64,' + 'A'.repeat(54616) }))
      .rejects.toMatchObject({ code: '23514' })
    await expect(other.logRecipe(randomUUID(), saved.id, '2026-10-25', 'breakfast', 1)).rejects.toMatchObject({ code: 'P0002' })

    const logRequest = randomUUID()
    const [entryId, sameEntry] = await Promise.all([
      recipes.logRecipe(logRequest, saved.id, '2026-10-25', 'breakfast', 1.5),
      recipes.logRecipe(logRequest, saved.id, '2026-10-25', 'breakfast', 1.5),
    ])
    expect(sameEntry).toBe(entryId)
    expect(await api.getEntry(entryId)).toMatchObject({
      nutrients: { 'energy-kcal': 525, proteins: 12.75 },
      recipe_photo_data: photo,
    })
    expect(await api.getRecipeEntryPhotos('2026-10-25')).toEqual(new Map([[entryId, photo]]))
    expect(await otherDiary.getRecipeEntryPhotos('2026-10-25')).toEqual(new Map())
    await recipes.saveRecipe(randomUUID(), saved.id, { ...input, servings: 4 })
    expect(await recipes.getRecipe(saved.id)).toMatchObject({
      nutrients_per_serving: { 'energy-kcal': 175, proteins: 4.25 },
      photo_data: photo,
    })
    const exported = must(await user.client.rpc('export_my_data'))
    expect(exported).toMatchObject({ recipes: [{ id: saved.id, servings: 4 }] })
    await recipes.deleteRecipe(saved.id)
    expect((await api.getDiaryDay('2026-10-25')).totals.energy_kcal).toBe(525)
    await api.copyPreviousDiaryMeal(randomUUID(), '2026-10-26', 'breakfast', 'Včerejší snídaně')
    const [group] = (await api.getDiaryDay('2026-10-26')).meals.breakfast.items
    expect(group).toMatchObject({ type: 'group', energy_kcal: 525, entries: [{ source: 'recipe', servings: 1.5 }] })
    expect([...(await api.getRecipeEntryPhotos('2026-10-26')).values()]).toEqual([photo])
    await api.updateEntry(entryId, { servings: 2 })
    expect(await api.getEntry(entryId)).toMatchObject({ energy_kcal: 700, recipe_photo_data: photo })
  })

  it('returns the stored entry to a retry sent while the first request still runs', async () => {
    const requestId = randomUUID()
    const input = { foodId: food.id, meal: 'dinner' as const, quantity: 80, servings: 1, portionId: null, days: ['2026-11-21'] }
    const [first, concurrent] = await Promise.all([api.logFood(requestId, input), api.logFood(requestId, input)])
    expect(first).toHaveLength(1)
    expect(concurrent.map((e) => e.id)).toEqual(first.map((e) => e.id))
  })

  it('logs the same food for several future days', async () => {
    const days = ['2026-11-19', '2026-11-20']
    const rows = await api.logFood(randomUUID(), { foodId: food.id, meal: 'snack', quantity: 50, servings: 1, portionId: null, days })
    expect(rows.map((r) => r.logged_on).sort()).toEqual(days)
  })

  it('stores calorie-only entries without a catalogue food and lets only their owner edit the nutrition', async () => {
    const sourceDay = '2026-10-19'
    const nextDay = '2026-10-20'
    const requestId = randomUUID()
    const add = () => api.logQuickNutrition(requestId, sourceDay, 'breakfast', { 'energy-kcal': 240 })
    const [first, retry] = await Promise.all([add(), add()])
    expect(retry.id).toBe(first.id)
    const initial = await api.getDiaryDay(sourceDay)
    expect(initial.meals.breakfast.items).toMatchObject([{ id: first.id, source: 'quick_add', food_id: null, complete: false }])
    expect(initial.totals).toMatchObject({ energy_kcal: 240, nutrients: { 'energy-kcal': 240 } })
    expect(initial.totals.nutrients).not.toHaveProperty('proteins')

    const macros = { 'energy-kcal': 275, proteins: 12.5, carbohydrates: 28, fat: 0 }
    await expect(createDiaryApi(stranger.client).updateQuickNutrition(first.id, sourceDay, 'breakfast', macros))
      .rejects.toMatchObject({ code: 'P0002' })
    const [regular] = await api.logFood(randomUUID(), {
      foodId: food.id, meal: 'breakfast', quantity: 75, servings: 1, portionId: null, days: [sourceDay],
    })
    await expect(api.updateQuickNutrition(regular!.id, sourceDay, 'breakfast', macros)).rejects.toMatchObject({ code: 'P0002' })
    expect(await api.updateQuickNutrition(first.id, sourceDay, 'breakfast', macros)).toBe(first.id)

    await api.copyPreviousDiaryMeal(randomUUID(), nextDay, 'breakfast', 'Snídaně z předchozího dne')
    const copied = (await api.getDiaryDay(nextDay)).meals.breakfast.items
    expect(copied).toMatchObject([{ type: 'group', entries: [
      { source: 'quick_add', energy_kcal: 275, protein_g: 12.5, carbs_g: 28, fat_g: 0, complete: true },
      { food_id: food.id, amount: 75 },
    ] }])
  })

  it('writes a batch all at once and retries it without creating duplicate entries', async () => {
    const targetDay = '2026-10-22'
    const items = [
      { foodId: food.id, quantity: 80, servings: 2 },
      { foodId: food.id, quantity: 120, servings: 1.5 },
    ]
    await expect(api.logFoodBatch(randomUUID(), targetDay, 'lunch', [items[0]!, { ...items[1]!, foodId: -1 }]))
      .rejects.toMatchObject({ code: 'P0002' })
    expect((await api.getDiaryDay(targetDay)).meals.lunch.items).toEqual([])

    const requestId = randomUUID()
    const add = () => api.logFoodBatch(requestId, targetDay, 'lunch', items)
    const [ids, retry] = await Promise.all([add(), add()])
    expect(retry).toEqual(ids)
    expect(new Set(ids).size).toBe(2)
    expect((await api.getDiaryDay(targetDay)).meals.lunch.items).toMatchObject([
      { type: 'entry', id: ids[0], amount: 160 },
      { type: 'entry', id: ids[1], amount: 180 },
    ])
  })

  it('saves selected entries as a private template and logs or copies a meal once per request', async () => {
    const sourceDay = '2026-10-13'
    const targetDay = '2026-10-14'
    const [entry] = await api.logFood(randomUUID(), {
      foodId: food.id, meal: 'lunch', quantity: 75, servings: 2, portionId: null, days: [sourceDay],
    })
    await api.logWater(randomUUID(), { day: sourceDay, meal: 'lunch', quantity: 250 })

    await expect(api.saveDiaryMeal(randomUUID(), 'Chybné jídlo', sourceDay, 'lunch', [entry!.id, -1]))
      .rejects.toMatchObject({ hint: 'saved_meal_entries_unavailable' })
    expect(await api.listSavedMeals()).toEqual([])

    const saveRequest = randomUUID()
    const save = () => api.saveDiaryMeal(saveRequest, 'Oběd', sourceDay, 'lunch', [entry!.id])
    const [id, retryId] = await Promise.all([save(), save()])
    expect(retryId).toBe(id)
    expect(await api.listSavedMeals()).toMatchObject([{ id, name: 'Oběd', saved_meal_items: [{}] }])
    const strangerApi = createDiaryApi(stranger.client)
    expect(await strangerApi.listSavedMeals()).toEqual([])
    await expect(strangerApi.logSavedMeal(randomUUID(), id, targetDay, 'dinner')).rejects.toMatchObject({ code: 'P0002' })

    const logRequest = randomUUID()
    const logged = await api.logSavedMeal(logRequest, id, targetDay, 'dinner')
    expect(await api.logSavedMeal(logRequest, id, targetDay, 'dinner')).toEqual(logged)
    const copyRequest = randomUUID()
    const copied = await api.copyPreviousDiaryMeal(copyRequest, targetDay, 'lunch', 'Oběd z předchozího dne')
    expect(await api.copyPreviousDiaryMeal(copyRequest, targetDay, 'lunch', 'Oběd z předchozího dne')).toBe(copied)

    const target = await api.getDiaryDay(targetDay)
    expect(target.meals.dinner.items).toMatchObject([{ type: 'group', name: 'Oběd', entries: [{ amount: 150 }] }])
    expect(target.meals.lunch.items).toMatchObject([{ type: 'group', id: copied, entries: [{ amount: 150 }, { amount: 250 }] }])
    expect(target.water.ml).toBe(250)
    expect((await api.getDiaryDay(sourceDay)).meals.lunch.items).toHaveLength(2)
  })

  it('edits amount and meal but never the server-computed nutrient snapshot', async () => {
    const [entry] = must(await user.client.from('food_log_entries').select('id, energy_kcal').eq('logged_on', day))
    const edited = await api.updateEntry(entry!.id, { servings: 1, meal: 'dinner' })
    expect(edited.meal).toBe('dinner')
    expect(Number(edited.energy_kcal)).toBeCloseTo(Number(entry!.energy_kcal) / 2, 1)
    const forged = await user.client.from('food_log_entries').update({ energy_kcal: 1 } as never).eq('id', entry!.id)
    expect(forged.error).not.toBeNull()
  })

  it('counts only drinks measured in ml towards hydration (#15)', async () => {
    await api.logWater(randomUUID(), { day, meal: 'breakfast', quantity: 500 })
    if (juice.id) {
      await api.logFood(randomUUID(), { foodId: juice.id, meal: 'breakfast', quantity: 200, servings: 1, portionId: null, days: [day] })
    }
    expect((await api.getDiaryDay(day)).water.ml).toBe(500)
    const legacy = await user.client.from('water_entries').insert({ logged_on: day, amount_ml: 250 } as never)
    expect(legacy.error).not.toBeNull()
  })

  it('keeps the diary private from other accounts', async () => {
    expect(must(await stranger.client.from('food_log_entries').select('id').eq('user_id', user.id))).toEqual([])
    expect((await createDiaryApi(stranger.client).getDiaryDay(day)).totals.entries).toBe(0)
    const [entry] = must(await user.client.from('food_log_entries').select('id').eq('logged_on', day).limit(1))
    const deleted = await stranger.client.from('food_log_entries').delete().eq('id', entry!.id).select()
    expect(deleted.data ?? []).toEqual([])
    expect((await api.getDiaryDay(day)).totals.entries).toBeGreaterThan(0)
  })

  it('applies a new target only from its start day (#17)', async () => {
    must(await user.client.from('nutrition_targets').upsert({ user_id: user.id, effective_from: '2026-11-01', energy_kcal: 2000, protein_g: 120, carbs_g: 220, fat_g: 70, water_ml: 2500, source: 'manual' }, { onConflict: 'user_id,effective_from' }).select())
    must(await user.client.from('nutrition_targets').upsert({ user_id: user.id, effective_from: '2026-11-20', energy_kcal: 2400, protein_g: 150, carbs_g: 250, fat_g: 80, water_ml: 3000, source: 'manual' }, { onConflict: 'user_id,effective_from' }).select())
    expect((await api.getDiaryDay('2026-11-18')).target).toMatchObject({ energy_kcal: 2000, effective_from: '2026-11-01' })
    expect((await api.getDiaryDay('2026-11-20')).target).toMatchObject({ energy_kcal: 2400, effective_from: '2026-11-20' })
  })

  it('records a standalone activity once per request id without changing the energy target (#22)', async () => {
    const before = (await api.getDiaryDay(day)).remaining!.energy_kcal
    const requestId = randomUUID()
    const input = { logged_on: day, activity_type: 'walk', duration_minutes: 45, energy_kcal: 200, note: null }
    const first = await api.saveActivity(requestId, null, input)
    expect((await api.saveActivity(requestId, null, input)).id).toBe(first.id)
    const after = await api.getDiaryDay(day)
    expect(after.activities.map((a) => a.activity_type)).toEqual(['walk'])
    expect(after.remaining!.energy_kcal).toBe(before)
  })

  it('stores a weight measurement once per request id and lets the owner correct it (#16)', async () => {
    const requestId = randomUUID()
    const first = await api.addWeight(requestId, day, 80.4)
    expect((await api.addWeight(requestId, day, 80.4)).id).toBe(first.id)
    expect((await api.listWeights(1)).total).toBe(1)
    await api.updateWeight(first.id, day, 80.2)
    const series = (await api.getWeightSeries(null, null)) as unknown as { weight_kg: number }[]
    expect(series.map((s) => Number(s.weight_kg))).toEqual([80.2])
    expect(must(await stranger.client.from('weight_entries').select('id').eq('user_id', user.id))).toEqual([])
  })

  it('creates a custom food once per request id and finds its EAN-13 by the UPC-A code (#13)', async () => {
    const upc = String(100_000_000_000 + Math.floor(Math.random() * 899_999_999_999))
    const input = { name: 'Testovací tyčinka', brand: null, kind: 'food' as const, base_unit: 'g' as const, barcode: `0${upc}`, nutrients: { 'energy-kcal': 400 } }
    const requestId = randomUUID()
    const created = await api.createCustomFood(requestId, input)
    expect((await api.createCustomFood(requestId, input)).id).toBe(created.id)
    expect((await api.searchFoodsByBarcode(upc)).map((f) => f.id)).toEqual([created.id])
    expect(await createDiaryApi(stranger.client).searchFoodsByBarcode(upc)).toEqual([])
  })
})
