import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { addDays, todayIn } from '../../src/lib/dates'
import { anonClient, befriend, createUser, deleteUser, must, sql, type TestUser } from './env'

let client: TestUser
let trainer: TestUser
let other: TestUser

beforeAll(async () => {
  ;[client, trainer, other] = await Promise.all([
    createUser('coaching-client'), createUser('coaching-trainer'), createUser('coaching-other'),
  ])
})

afterAll(async () => {
  await Promise.all([deleteUser(client), deleteUser(trainer), deleteUser(other)])
})

it('keeps coaching directional and enforces independent client permissions on every read and write', async () => {
  const coach = trainer.client
  const owner = client.client
  const outsider = other.client
  const tag = must(await coach.from('profiles').select('username').eq('id', trainer.id).single()).username
  const day = todayIn('Europe/Prague')
  const foods = must(await owner.from('foods').select('id, name').is('owner_id', null).is('retired_at', null).eq('kind', 'food').limit(1))
  const exercises = must(await owner.from('exercises').select('id').is('owner_id', null).is('archived_at', null).eq('kind', 'strength').limit(1))
  const food = foods[0]!
  const exercise = exercises[0]!

  expect(must(await coach.rpc('get_coaching')).enabled).toBe(false)
  expect((await owner.rpc('find_coach', { p_username: tag })).data).toBeNull()
  expect((await owner.rpc('request_coaching', { p_coach_id: trainer.id })).error?.hint).toBe('coach_unavailable')
  expect((await anonClient().rpc('get_coaching')).error).toBeTruthy()
  expect((await anonClient().rpc('find_coach', { p_username: tag })).error).toBeTruthy()
  expect((await coach.rpc('set_coach_mode', { p_enabled: true })).error).toBeNull()
  expect(must(await owner.rpc('find_coach', { p_username: `@${tag.toUpperCase()}` })).id).toBe(trainer.id)
  expect((await coach.rpc('request_coaching', { p_coach_id: client.id })).error?.hint).toBe('coach_unavailable')
  expect((await coach.rpc('request_coaching', { p_coach_id: trainer.id })).error?.code).toBe('22023')

  for (let attempt = 0; attempt < 2; attempt++)
    expect((await owner.rpc('request_coaching', { p_coach_id: trainer.id })).error).toBeNull()
  const received = must(await coach.rpc('get_coaching')).incoming
  expect(received).toHaveLength(1)
  const id = { p_relationship_id: received[0]!.id }
  const snapshot = { ...id, p_day: day }
  const progress = { ...id, p_days: 7 }
  const grant = { ...id, p_workouts: 'write', p_nutrition: 'none', p_share_weight: true } as const
  const olderDay = addDays(day, -8)
  expect((await owner.from('weight_entries').insert([
    { measured_on: olderDay, measured_at: `${olderDay}T08:00:00Z`, weight_kg: 83 },
    { measured_on: day, measured_at: `${day}T08:00:00Z`, weight_kg: 81 },
    { measured_on: day, measured_at: `${day}T09:00:00Z`, weight_kg: 80.5, note: 'Soukromá poznámka' },
  ])).error).toBeNull()
  const firstFood = { ...snapshot, p_food_id: food.id, p_meal: 'lunch' as const, p_quantity: 120, p_request_id: randomUUID() }
  const workout = {
    ...snapshot, p_name: 'Silový trénink', p_minutes: 42, p_request_id: randomUUID(),
    p_exercises: [{ exercise_id: exercise.id, sets: [{ reps: 8, load_kg: 50 }, { reps: 6, load_kg: 60 }] }],
  }

  const change = (p_workouts: 'none' | 'read' | 'write', p_nutrition: 'none' | 'read' | 'write') =>
    owner.rpc('update_coaching', { ...id, p_action: 'permissions', p_workouts, p_nutrition })

  expect((await owner.rpc('update_coaching', { ...id, p_action: 'accept' })).error).toBeTruthy()
  expect((await coach.rpc('get_coaching_day', snapshot)).error?.hint).toBe('coaching_unavailable')
  expect((await coach.rpc('get_coaching_progress', progress)).error?.hint).toBe('coaching_unavailable')
  expect((await owner.rpc('set_coaching_permissions', grant)).error?.hint).toBe('coaching_unavailable')
  expect((await change('write', 'write')).error).toBeTruthy()
  expect(must(await coach.rpc('get_friends'))).toEqual([])
  expect((await coach.rpc('update_coaching', { ...id, p_action: 'accept' })).error).toBeNull()
  expect(must(await coach.rpc('get_coaching')).clients).toHaveLength(1)
  expect(must(await coach.rpc('get_coaching_day', snapshot))).toMatchObject({ workouts: null, nutrition: null })
  expect(must(await coach.rpc('get_coaching_progress', progress))).toMatchObject({
    from: addDays(day, -6), to: day, weight: null, workouts: null, nutrition: null,
  })
  expect((await outsider.rpc('get_coaching_progress', progress)).error?.hint).toBe('coaching_unavailable')
  expect((await owner.rpc('get_coaching_progress', progress)).error?.hint).toBe('coaching_unavailable')
  expect((await anonClient().rpc('get_coaching_progress', progress)).error).toBeTruthy()
  expect((await anonClient().rpc('set_coaching_permissions', grant)).error).toBeTruthy()
  expect((await coach.rpc('set_coaching_permissions', grant)).error?.hint).toBe('coaching_unavailable')
  expect((await coach.rpc('get_coaching_progress', { ...progress, p_days: 366 })).error?.code).toBe('22023')
  expect((await outsider.rpc('get_coaching_day', snapshot)).error?.hint).toBe('coaching_unavailable')
  expect((await coach.rpc('update_coaching', { ...id, p_action: 'permissions', p_workouts: 'write', p_nutrition: 'write' })).error).toBeTruthy()
  expect((await coach.rpc('log_coaching_food', firstFood)).error?.hint).toBe('coaching_access_changed')

  expect((await change('read', 'write')).error).toBeNull()
  expect((await coach.rpc('log_coaching_workout', workout)).error?.hint).toBe('coaching_access_changed')
  expect((await outsider.rpc('log_coaching_food', firstFood)).error?.hint).toBe('coaching_access_changed')
  const foodId = must(await coach.rpc('log_coaching_food', firstFood))
  expect(must(await coach.rpc('log_coaching_food', firstFood))).toBe(foodId)
  expect(must(await coach.rpc('get_coaching_day', snapshot)).nutrition).toEqual([
    expect.objectContaining({ id: foodId, name: food.name, amount: 120 }),
  ])
  expect(must(await owner.rpc('get_diary_day', { p_day: day })).meals.lunch.items).toMatchObject([{ id: foodId, name: food.name }])
  expect(must(await coach.from('food_log_entries').select('id').eq('id', foodId))).toEqual([])
  expect(must(await coach.rpc('get_coaching_progress', progress))).toMatchObject({
    weight: null, workouts: { completed: 0 }, nutrition: { logged_days: 1 },
  })

  expect((await change('write', 'none')).error).toBeNull()
  await sql("insert into public.workout_sessions (user_id, name, performed_on) values ($1, 'Probíhající', $2)", [client.id, day])
  const workoutId = must(await coach.rpc('log_coaching_workout', workout))
  expect(must(await coach.rpc('log_coaching_workout', workout))).toBe(workoutId)
  const savedWorkout = must(await owner.rpc('get_workout_session', { p_session_id: workoutId }))
  expect(savedWorkout).toMatchObject({ name: 'Silový trénink', duration_seconds: 2520, status: 'completed' })
  expect(savedWorkout.exercises[0]?.sets).toMatchObject([{ reps: 8, load_kg: 50 }, { reps: 6, load_kg: 60 }])
  const live = must(await owner.rpc('get_active_workout_session'))
  expect(live.name).toBe('Probíhající')
  expect((await owner.rpc('log_workout_set', {
    p_session_exercise_id: savedWorkout.exercises[0]!.id, p_reps: 8, p_load_kg: 50,
  })).error?.message).toContain('The workout is not running')
  const sharedWorkout = must(await coach.rpc('get_coaching_day', snapshot))
  expect(sharedWorkout).toMatchObject({
    nutrition: null,
    workouts: [{
      id: workoutId, name: 'Silový trénink', status: 'completed', duration_seconds: 2520,
      exercises: [{ sets: [{ reps: 8, load_kg: 50 }, { reps: 6, load_kg: 60 }] }],
    }],
  })
  expect(sharedWorkout.workouts?.[0]).not.toHaveProperty('body_weight_kg')
  expect(sharedWorkout.workouts?.[0]).not.toHaveProperty('user_id')
  expect(sharedWorkout.workouts?.[0]?.exercises[0]?.sets[0]).not.toHaveProperty('user_id')
  expect((await coach.rpc('log_coaching_food', firstFood)).error?.hint).toBe('coaching_access_changed')
  expect(must(await coach.from('workout_sessions').select('id').eq('id', workoutId))).toEqual([])

  expect((await owner.rpc('set_coaching_permissions', grant)).error).toBeNull()
  expect(must(await owner.rpc('get_coaching')).coaches[0]?.share_weight).toBe(true)
  expect(must(await coach.rpc('get_coaching_progress', progress))).toMatchObject({
    workouts: { completed: 1, duration_seconds: 2520, sets: 2 },
    nutrition: null,
  })
  const latest = { day, weight_kg: 80.5 }
  expect(must(await coach.rpc('get_coaching_progress', progress)).weight).toEqual({ latest, series: [latest] })
  expect(must(await coach.rpc('get_coaching_progress', { ...progress, p_days: 30 })).weight?.series).toEqual([
    { day: olderDay, weight_kg: 83 }, latest,
  ])
  expect(must(await coach.from('weight_entries').select('weight_kg').eq('user_id', client.id))).toEqual([])
  expect((await owner.rpc('set_coaching_permissions', { ...grant, p_share_weight: false })).error).toBeNull()
  expect(must(await coach.rpc('get_coaching_progress', progress)).weight).toBeNull()

  expect((await coach.rpc('set_coach_mode', { p_enabled: false })).error).toBeNull()
  expect((await outsider.rpc('request_coaching', { p_coach_id: trainer.id })).error?.hint).toBe('coach_unavailable')
  expect(must(await coach.rpc('get_coaching_day', snapshot)).workouts).toHaveLength(1)
  expect(must(await owner.rpc('export_my_data'))).toHaveProperty('coaching.coaches')

  await befriend(client, trainer)
  expect((await owner.rpc('update_coaching', { ...id, p_action: 'end' })).error).toBeNull()
  expect((await coach.rpc('get_coaching_day', snapshot)).error?.hint).toBe('coaching_unavailable')
  expect((await coach.rpc('get_coaching_progress', progress)).error?.hint).toBe('coaching_unavailable')
  expect((await coach.rpc('log_coaching_workout', workout)).error?.hint).toBe('coaching_access_changed')
  expect(must(await coach.rpc('get_friends'))).toHaveLength(1)
  expect(must(await owner.rpc('get_workout_session', { p_session_id: workoutId })).id).toBe(workoutId)
})
