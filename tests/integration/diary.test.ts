import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUser, must, sql, type TestUser } from './env'

interface DiaryDay {
  totals: { entries: number; energy_kcal: number }
  meals: Record<string, { energy_kcal: number; items: { id: number; name: string }[] }>
  water: { ml: number; target_ml: number }
  target: { energy_kcal: number; effective_from: string } | null
  remaining: { energy_kcal: number } | null
  activities: { activity_type: string }[]
}

// #11, #12, #15, #16, #17, #22, #31 against the persisted data model.
describe('diary, hydration, weight and targets', () => {
  let user: TestUser
  let stranger: TestUser
  let food: { id: number; kcal: number }
  let water: { id: number }
  let juice: { id: number }
  const day = '2026-11-18'

  beforeAll(async () => {
    ;[user, stranger] = await Promise.all([createUser('diary'), createUser('diary-stranger')])
    const [off] = await sql<{ id: number; kcal: number }>(
      `select id, (nutrients ->> 'energy-kcal')::numeric as kcal from public.foods
       where source = 'off' and kind = 'food' and base_unit = 'g' and (nutrients ->> 'energy-kcal')::numeric > 50 and retired_at is null
       order by id limit 1`,
    )
    food = { id: Number(off!.id), kcal: Number(off!.kcal) }
    const [w] = await sql<{ id: number }>(`select id from public.foods where source = 'system' and source_ref = 'water'`)
    water = { id: Number(w!.id) }
    const [j] = await sql<{ id: number }>(
      `select id from public.foods where kind = 'drink' and base_unit = 'g' and owner_id is null and retired_at is null order by id limit 1`,
    )
    juice = { id: Number(j?.id ?? 0) }
  })

  afterAll(async () => {
    await Promise.all([deleteUser(user), deleteUser(stranger)])
  })

  const diary = async (d = day) => must(await user.client.rpc('get_diary_day', { p_day: d })) as unknown as DiaryDay

  it('logs a food once even when the request is retried', async () => {
    const requestId = randomUUID()
    const args = { p_food_id: food.id, p_meal: 'lunch' as const, p_quantity: 150, p_servings: 2, p_days: [day], p_client_request_id: requestId }
    const first = must(await user.client.rpc('log_food', args))
    const retry = must(await user.client.rpc('log_food', args))
    expect(retry.map((e) => e.id)).toEqual(first.map((e) => e.id))

    const d = await diary()
    expect(d.totals.entries).toBe(1)
    expect(d.meals.lunch!.items).toHaveLength(1)
    expect(d.totals.energy_kcal).toBeCloseTo((food.kcal * 300) / 100, 0)
  })

  it('logs the same food for several future days', async () => {
    const days = ['2026-11-19', '2026-11-20']
    const rows = must(await user.client.rpc('log_food', { p_food_id: food.id, p_meal: 'snack', p_quantity: 50, p_days: days, p_client_request_id: randomUUID() }))
    expect(rows.map((r) => r.logged_on).sort()).toEqual(days)
  })

  it('edits amount and meal but never the server-computed nutrient snapshot', async () => {
    const [entry] = must(await user.client.from('food_log_entries').select('id, energy_kcal').eq('logged_on', day))
    const edited = must(await user.client.from('food_log_entries').update({ servings: 1, meal: 'dinner' }).eq('id', entry!.id).select('meal, energy_kcal').single())
    expect(edited.meal).toBe('dinner')
    expect(Number(edited.energy_kcal)).toBeCloseTo(Number(entry!.energy_kcal) / 2, 1)
    const forged = await user.client.from('food_log_entries').update({ energy_kcal: 1 } as never).eq('id', entry!.id)
    expect(forged.error).not.toBeNull()
  })

  it('counts only drinks measured in ml towards hydration (#15)', async () => {
    must(await user.client.rpc('log_food', { p_food_id: water.id, p_meal: 'breakfast', p_quantity: 250, p_servings: 2, p_days: [day], p_client_request_id: randomUUID() }))
    if (juice.id) {
      must(await user.client.rpc('log_food', { p_food_id: juice.id, p_meal: 'breakfast', p_quantity: 200, p_days: [day], p_client_request_id: randomUUID() }))
    }
    const d = await diary()
    expect(d.water.ml).toBe(500)
    const legacy = await user.client.from('water_entries').insert({ logged_on: day, amount_ml: 250 } as never)
    expect(legacy.error).not.toBeNull()
  })

  it('keeps the diary private from other accounts', async () => {
    expect(must(await stranger.client.from('food_log_entries').select('id').eq('user_id', user.id))).toEqual([])
    const foreign = (must(await stranger.client.rpc('get_diary_day', { p_day: day })) as unknown as DiaryDay).totals.entries
    expect(foreign).toBe(0)
    const [entry] = must(await user.client.from('food_log_entries').select('id').eq('logged_on', day).limit(1))
    const deleted = await stranger.client.from('food_log_entries').delete().eq('id', entry!.id).select()
    expect(deleted.data ?? []).toEqual([])
    expect((await diary()).totals.entries).toBeGreaterThan(0)
  })

  it('applies a new target only from its start day (#17)', async () => {
    must(await user.client.from('nutrition_targets').upsert({ user_id: user.id, effective_from: '2026-11-01', energy_kcal: 2000, protein_g: 120, carbs_g: 220, fat_g: 70, water_ml: 2500, source: 'manual' }, { onConflict: 'user_id,effective_from' }).select())
    must(await user.client.from('nutrition_targets').upsert({ user_id: user.id, effective_from: '2026-11-20', energy_kcal: 2400, protein_g: 150, carbs_g: 250, fat_g: 80, water_ml: 3000, source: 'manual' }, { onConflict: 'user_id,effective_from' }).select())
    expect((await diary('2026-11-18')).target).toMatchObject({ energy_kcal: 2000, effective_from: '2026-11-01' })
    expect((await diary('2026-11-20')).target).toMatchObject({ energy_kcal: 2400, effective_from: '2026-11-20' })
  })

  it('records a standalone activity without changing the energy target (#22)', async () => {
    const before = (await diary()).remaining!.energy_kcal
    must(await user.client.from('activity_entries').insert({ logged_on: day, activity_type: 'walk', duration_minutes: 45, energy_kcal: 200 }).select())
    const after = await diary()
    expect(after.activities.map((a) => a.activity_type)).toEqual(['walk'])
    expect(after.remaining!.energy_kcal).toBe(before)
  })

  it('stores a weight measurement once per request id and lets the owner correct it (#16)', async () => {
    const requestId = randomUUID()
    must(await user.client.from('weight_entries').insert({ measured_on: day, weight_kg: 80.4, client_request_id: requestId }).select())
    const retry = await user.client.from('weight_entries').insert({ measured_on: day, weight_kg: 80.4, client_request_id: requestId })
    expect(retry.error?.code).toBe('23505')
    const rows = must(await user.client.from('weight_entries').select('id, weight_kg'))
    expect(rows).toHaveLength(1)
    must(await user.client.from('weight_entries').update({ weight_kg: 80.2 }).eq('id', rows[0]!.id).select())
    const series = must(await user.client.rpc('get_weight_series', {})) as unknown as { weight_kg: number }[]
    expect(series.map((s) => Number(s.weight_kg))).toEqual([80.2])
    expect(must(await stranger.client.from('weight_entries').select('id').eq('user_id', user.id))).toEqual([])
  })
})
