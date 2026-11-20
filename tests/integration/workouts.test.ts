import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUser, must, type TestUser } from './env'

interface Session {
  id: number
  status: string
  exercises: { id: number; exercise_id: number; planned_sets: number; sets: { set_number: number; load_kg: number; reps: number }[] }[]
}

// #18–#21, #25, #42 on the persisted workout model.
describe('workouts, sessions, e1RM and recovery', () => {
  let user: TestUser
  let stranger: TestUser
  let squat: number
  let bench: number
  let workoutId: number

  beforeAll(async () => {
    ;[user, stranger] = await Promise.all([createUser('lifter'), createUser('lifter-stranger')])
    const exercises = must(await user.client.rpc('search_exercises', { p_limit: 200 }))
    expect(exercises.length).toBeGreaterThan(1)
    squat = exercises[0]!.id
    bench = exercises[1]!.id
  })

  afterAll(async () => {
    await Promise.all([deleteUser(user), deleteUser(stranger)])
  })

  it('creates a custom exercise visible only to its author (#18)', async () => {
    const own = must(await user.client.from('exercises').insert({ name: `Vlastní cvik ${randomUUID().slice(0, 4)}`, muscle_group: 'chest' }).select().single())
    const mine = must(await user.client.rpc('search_exercises', { p_query: own.name }))
    expect(mine.map((e) => e.id)).toContain(own.id)
    const theirs = must(await stranger.client.rpc('search_exercises', { p_query: own.name }))
    expect(theirs.map((e) => e.id)).not.toContain(own.id)
  })

  it('saves a routine atomically and idempotently (#19)', async () => {
    const requestId = randomUUID()
    const plan = [
      { exercise_id: squat, sets: 2, rest_seconds: 120 },
      { exercise_id: bench, sets: 1, rest_seconds: 90 },
    ]
    workoutId = Number(must(await user.client.rpc('save_workout', { p_workout_id: null as unknown as number, p_name: 'Nohy a hrudník', p_exercises: plan, p_client_request_id: requestId })))
    const retry = Number(must(await user.client.rpc('save_workout', { p_workout_id: null as unknown as number, p_name: 'Nohy a hrudník', p_exercises: plan, p_client_request_id: requestId })))
    expect(retry).toBe(workoutId)
    expect(must(await user.client.from('workouts').select('id'))).toHaveLength(1)

    must(await user.client.rpc('save_workout', { p_workout_id: workoutId, p_name: 'Nohy', p_exercises: [plan[0]!] }))
    const rows = must(await user.client.from('workout_exercises').select('exercise_id, sets').eq('workout_id', workoutId))
    expect(rows).toEqual([{ exercise_id: squat, sets: 2 }])

    const foreign = await stranger.client.rpc('save_workout', { p_workout_id: workoutId, p_name: 'Cizí', p_exercises: [] })
    expect(foreign.error).not.toBeNull()
  })

  it('runs a session set by set, survives a retried set and finishes (#20)', async () => {
    const started = must(await user.client.rpc('start_workout_session', { p_workout_id: workoutId })) as unknown as Session
    const exercise = started.exercises[0]!
    must(await user.client.rpc('log_workout_set', { p_session_exercise_id: exercise.id, p_load_kg: 100, p_reps: 5, p_set_number: 1 }))
    must(await user.client.rpc('log_workout_set', { p_session_exercise_id: exercise.id, p_load_kg: 100, p_reps: 5, p_set_number: 1 }))
    must(await user.client.rpc('pause_workout_session', { p_session_id: started.id }))
    must(await user.client.rpc('resume_workout_session', { p_session_id: started.id }))
    must(await user.client.rpc('log_workout_set', { p_session_exercise_id: exercise.id, p_load_kg: 110, p_reps: 3, p_set_number: 2 }))
    must(await user.client.rpc('complete_session_exercise', { p_session_exercise_id: exercise.id }))
    const finished = must(await user.client.rpc('finish_workout_session', { p_session_id: started.id, p_aborted: false })) as unknown as Session
    expect(finished.status).toBe('completed')
    expect(finished.exercises[0]!.sets.map((s) => [s.set_number, Number(s.load_kg), s.reps])).toEqual([
      [1, 100, 5],
      [2, 110, 3],
    ])

    const reloaded = must(await user.client.rpc('get_workout_session', { p_session_id: started.id })) as unknown as Session
    expect(reloaded.exercises[0]!.sets).toHaveLength(2)
    expect((await stranger.client.rpc('get_workout_session', { p_session_id: started.id })).data).toBeNull()
  })

  it('reports e1RM from the best set of the day with Brzycki (#25)', async () => {
    const history = must(await user.client.rpc('get_exercise_e1rm_history', { p_exercise_id: squat }))
    expect(history).toHaveLength(1)
    // 110 kg × 3 → 110 × 36 / 34 = 116.47 beats 100 kg × 5 → 112.5
    expect(Number(history[0]!.e1rm_kg)).toBeCloseTo(116.5, 0)
    expect(Number(history[0]!.load_kg)).toBe(110)
    const last = must(await user.client.rpc('get_exercise_last_performance', {}))
    expect(last.find((r) => r.exercise_id === squat)).toMatchObject({ reps: 3 })
    expect(must(await stranger.client.rpc('get_exercise_e1rm_history', { p_exercise_id: squat }))).toEqual([])
  })

  it('counts recovery from completion with the default or the routine override (#42)', async () => {
    const [overview] = must(await user.client.rpc('get_workouts_overview'))
    expect(overview!.recovery_hours).toBe(72)
    expect(overview!.recovery_override).toBe(false)
    const remaining = Number(overview!.recovery_remaining_seconds)
    expect(remaining).toBeGreaterThan(71 * 3600)

    must(await user.client.from('workouts').update({ recovery_hours: 24 }).eq('id', workoutId).select())
    const [overridden] = must(await user.client.rpc('get_workouts_overview'))
    expect(overridden!.recovery_override).toBe(true)
    expect(Number(overridden!.recovery_remaining_seconds)).toBeLessThanOrEqual(24 * 3600)

    must(await user.client.from('profile_details').update({ default_recovery_hours: 48 }).eq('user_id', user.id).select())
    must(await user.client.from('workouts').update({ recovery_hours: null }).eq('id', workoutId).select())
    const [defaulted] = must(await user.client.rpc('get_workouts_overview'))
    expect(defaulted!.recovery_hours).toBe(48)
  })
})
