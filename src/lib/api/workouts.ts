import { supabase } from '../../utils/supabase'
import type { Database, Tables } from '../../types/database'
import { unwrap } from '../errors'

export type Exercise = Tables<'exercises'>
export type MuscleGroup = Tables<'muscle_groups'>
export type SessionStatus = Database['public']['Enums']['workout_session_status']
export type ExerciseKind = 'strength' | 'cardio'
export type CardioType = 'walk_run' | 'other'
export type CardioMode = 'stopwatch' | 'timer'
export type CardioEntry = Tables<'workout_cardio_entries'>

/** Optional cardio targets shared by the routine and the running session. */
export interface CardioTargets {
  cardio_mode: CardioMode
  target_duration_seconds: number | null
  target_speed_kmh: number | null
  target_incline_pct: number | null
  target_level: number | null
}

export interface WorkoutOverview {
  workout_id: number
  name: string
  position: number
  is_favorite: boolean
  recovery_override: boolean
  exercise_count: number
  total_sets: number
  total_rest_seconds: number
  estimated_duration_seconds: number
  estimated_energy_kcal: number
  recovery_hours: number
  last_completed_at: string | null
  ready_at: string | null
  recovery_remaining_seconds: number
}

export interface PlanExercise extends Partial<CardioTargets> {
  exercise_id: number
  name: string
  muscle_group: string
  kind?: ExerciseKind
  sets: number
  rest_seconds: number
}

export interface SessionSet {
  id: number
  set_number: number
  load_kg: number
  reps: number
  e1rm_kg: number | null
  completed_at: string
}

export interface SessionExercise {
  id: number
  exercise_id: number | null
  name: string
  position: number
  planned_sets: number
  rest_seconds: number
  target_reps: number | null
  completed_at: string | null
  skipped: boolean
  kind: ExerciseKind
  cardio_mode: CardioMode | null
  target_duration_seconds: number | null
  target_speed_kmh: number | null
  target_incline_pct: number | null
  target_level: number | null
  sets: SessionSet[]
  cardio: CardioEntry | null
}

export interface SessionPayload {
  id: number
  workout_id: number | null
  name: string
  status: SessionStatus
  performed_on: string
  started_at: string
  paused_at: string | null
  ended_at: string | null
  duration_seconds: number | null
  energy_kcal: number | null
  elapsed_seconds: number
  exercises: SessionExercise[]
}

export async function getMuscleGroups(): Promise<MuscleGroup[]> {
  return unwrap(await supabase.from('muscle_groups').select('*').order('sort'))
}

export async function searchExercises(query: string, muscleGroup: string | null): Promise<Exercise[]> {
  return (
    unwrap(await supabase.rpc('search_exercises', { p_query: query || undefined, p_muscle_group: muscleGroup ?? undefined, p_limit: 200 })) ?? []
  )
}

export async function listMyExercises(userId: string): Promise<Exercise[]> {
  return unwrap(await supabase.from('exercises').select('*').eq('owner_id', userId).order('archived_at', { nullsFirst: true }).order('name'))
}

export interface ExerciseInput {
  name: string
  muscle_group: string
  equipment: string | null
  description: string | null
  kind?: ExerciseKind
  cardio_type?: CardioType | null
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  return unwrap(await supabase.from('exercises').insert(input).select().single())
}

export async function updateExercise(id: number, input: Partial<ExerciseInput> & { archived_at?: string | null }): Promise<Exercise> {
  return unwrap(await supabase.from('exercises').update(input).eq('id', id).select().single())
}

/** Routines drop the exercise (cascade); logged sets keep their snapshot and just lose the link. */
export async function deleteExercise(id: number): Promise<void> {
  unwrap(await supabase.from('exercises').delete().eq('id', id))
}

export async function getWorkoutsOverview(): Promise<WorkoutOverview[]> {
  return (unwrap(await supabase.rpc('get_workouts_overview')) ?? []) as WorkoutOverview[]
}

export async function getWorkout(id: number) {
  const workout = unwrap(await supabase.from('workouts').select('*').eq('id', id).maybeSingle())
  if (!workout) return null
  const rows = unwrap(
    await supabase
      .from('workout_exercises')
      .select(
        'exercise_id, sets, rest_seconds, position, cardio_mode, target_duration_seconds, target_speed_kmh, target_incline_pct, target_level, exercises(name, muscle_group, kind)',
      )
      .eq('workout_id', id)
      .order('position')
      .order('id'),
  )
  const exercises: PlanExercise[] = (rows ?? []).map((r) => {
    const kind = (r.exercises?.kind ?? 'strength') as ExerciseKind
    return {
      exercise_id: r.exercise_id,
      name: r.exercises?.name ?? 'Cvik',
      muscle_group: r.exercises?.muscle_group ?? '',
      kind,
      sets: r.sets,
      rest_seconds: r.rest_seconds,
      ...(kind === 'cardio'
        ? {
            cardio_mode: (r.cardio_mode ?? 'stopwatch') as CardioMode,
            target_duration_seconds: r.target_duration_seconds,
            target_speed_kmh: r.target_speed_kmh,
            target_incline_pct: r.target_incline_pct,
            target_level: r.target_level,
          }
        : {}),
    }
  })
  return { workout, exercises }
}

export async function saveWorkout(requestId: string, id: number | null, name: string, exercises: PlanExercise[]): Promise<number> {
  return unwrap(
    await supabase.rpc('save_workout', {
      // JSON null creates a new routine; the generated type does not model nullable SQL arguments.
      p_workout_id: id as number,
      p_name: name,
      p_exercises: exercises.map((e) =>
        e.kind === 'cardio'
          ? {
              exercise_id: e.exercise_id,
              cardio_mode: e.cardio_mode ?? 'stopwatch',
              target_duration_seconds: e.target_duration_seconds ?? null,
              target_speed_kmh: e.target_speed_kmh ?? null,
              target_incline_pct: e.target_incline_pct ?? null,
              target_level: e.target_level ?? null,
            }
          : { exercise_id: e.exercise_id, sets: e.sets, rest_seconds: e.rest_seconds },
      ),
      p_client_request_id: requestId,
    }),
  ) as number
}

export async function archiveWorkout(id: number): Promise<void> {
  unwrap(await supabase.from('workouts').update({ archived_at: new Date().toISOString() }).eq('id', id))
}

export async function setWorkoutRecovery(id: number, hours: number | null): Promise<void> {
  unwrap(await supabase.from('workouts').update({ recovery_hours: hours }).eq('id', id))
}

export async function setWorkoutFavorite(id: number, favorite: boolean): Promise<void> {
  unwrap(await supabase.from('workouts').update({ is_favorite: favorite }).eq('id', id))
}

export async function renameWorkout(id: number, name: string): Promise<void> {
  unwrap(await supabase.from('workouts').update({ name: name.trim() }).eq('id', id))
}

/** Exercises cascade; finished sessions keep their snapshot and just lose the workout link. */
export async function deleteWorkout(id: number): Promise<void> {
  unwrap(await supabase.from('workouts').delete().eq('id', id))
}

export async function startSession(workoutId: number): Promise<SessionPayload> {
  return unwrap(await supabase.rpc('start_workout_session', { p_workout_id: workoutId })) as unknown as SessionPayload
}

export async function getActiveSession(): Promise<SessionPayload | null> {
  return (unwrap(await supabase.rpc('get_active_workout_session')) as unknown as SessionPayload | null) ?? null
}

export async function getSession(id: number): Promise<SessionPayload | null> {
  return (unwrap(await supabase.rpc('get_workout_session', { p_session_id: id })) as unknown as SessionPayload | null) ?? null
}

export async function logSet(sessionExerciseId: number, setNumber: number, loadKg: number, reps: number) {
  return unwrap(
    await supabase.rpc('log_workout_set', {
      p_session_exercise_id: sessionExerciseId,
      p_load_kg: loadKg,
      p_reps: reps,
      p_set_number: setNumber,
    }),
  )
}

export async function completeExercise(sessionExerciseId: number, skipped: boolean) {
  return unwrap(await supabase.rpc('complete_session_exercise', { p_session_exercise_id: sessionExerciseId, p_skipped: skipped }))
}

export interface CardioInput {
  duration_seconds: number
  speed_kmh: number | null
  incline_pct: number | null
  level: number | null
  avg_heart_rate: number | null
  distance_km: number | null
}

/** Saves the measured block (replacing an earlier one); the server computes distance and energy and completes the exercise. */
export async function logCardio(sessionExerciseId: number, input: CardioInput): Promise<CardioEntry> {
  return unwrap(
    await supabase.rpc('log_cardio', {
      p_session_exercise_id: sessionExerciseId,
      p_duration_seconds: input.duration_seconds,
      p_speed_kmh: input.speed_kmh ?? undefined,
      p_incline_pct: input.incline_pct ?? undefined,
      p_level: input.level ?? undefined,
      p_avg_heart_rate: input.avg_heart_rate ?? undefined,
      p_distance_km: input.distance_km ?? undefined,
    }),
  ) as CardioEntry
}

export async function pauseSession(id: number): Promise<SessionPayload> {
  return unwrap(await supabase.rpc('pause_workout_session', { p_session_id: id })) as unknown as SessionPayload
}

export async function resumeSession(id: number): Promise<SessionPayload> {
  return unwrap(await supabase.rpc('resume_workout_session', { p_session_id: id })) as unknown as SessionPayload
}

export async function finishSession(id: number, aborted: boolean): Promise<SessionPayload> {
  return unwrap(await supabase.rpc('finish_workout_session', { p_session_id: id, p_aborted: aborted })) as unknown as SessionPayload
}

export const HISTORY_PAGE = 10

export type DaySession = Pick<Tables<'workout_sessions'>, 'id' | 'name' | 'status' | 'duration_seconds' | 'energy_kcal'>

/** Finished (completed or ended early) workout sessions performed on a diary day. */
export async function getDaySessions(day: string): Promise<DaySession[]> {
  return (
    unwrap(
      await supabase
        .from('workout_sessions')
        .select('id, name, status, duration_seconds, energy_kcal')
        .eq('performed_on', day)
        .in('status', ['completed', 'aborted'])
        .order('started_at'),
    ) ?? []
  )
}

export async function getHistory(page: number) {
  const rows = unwrap(await supabase.rpc('get_workout_history', { p_limit: HISTORY_PAGE, p_offset: (page - 1) * HISTORY_PAGE })) ?? []
  return { rows, total: Number(rows[0]?.total_count ?? 0) }
}

export async function updateSet(id: number, loadKg: number, reps: number): Promise<SessionSet> {
  return unwrap(
    await supabase
      .from('workout_sets')
      .update({ load_kg: loadKg, reps })
      .eq('id', id)
      .select('id, set_number, load_kg, reps, e1rm_kg, completed_at')
      .single(),
  )
}

export async function deleteSet(id: number): Promise<void> {
  unwrap(await supabase.from('workout_sets').delete().eq('id', id))
}

export async function deleteSession(id: number): Promise<void> {
  unwrap(await supabase.from('workout_sessions').delete().eq('id', id))
}

export async function getLastPerformance(muscleGroup: string | null) {
  return unwrap(await supabase.rpc('get_exercise_last_performance', { p_muscle_group: muscleGroup ?? undefined })) ?? []
}

export interface PreviousPerformance {
  performed_on: string
  sets: Pick<SessionSet, 'set_number' | 'load_kg' | 'reps'>[]
  cardio: CardioEntry | null
}

/** The last time the exercise was trained outside the given session exercises (all sets of that one occurrence). */
export async function getPreviousPerformance(
  exerciseId: number,
  kind: ExerciseKind,
  excludeSessionExerciseIds: number[],
): Promise<PreviousPerformance | null> {
  const exclude = `(${excludeSessionExerciseIds.join(',')})`
  if (kind === 'cardio') {
    let query = supabase.from('workout_cardio_entries').select('*').eq('exercise_id', exerciseId)
    if (excludeSessionExerciseIds.length) query = query.not('session_exercise_id', 'in', exclude)
    const cardio = unwrap(
      await query.order('performed_on', { ascending: false }).order('completed_at', { ascending: false }).limit(1).maybeSingle(),
    )
    return cardio ? { performed_on: cardio.performed_on, sets: [], cardio } : null
  }

  let query = supabase.from('workout_sets').select('session_exercise_id, set_number, load_kg, reps, performed_on').eq('exercise_id', exerciseId)
  if (excludeSessionExerciseIds.length) query = query.not('session_exercise_id', 'in', exclude)
  // One occurrence has at most 50 sets, so the newest 50 rows always contain the whole last occurrence.
  const rows = unwrap(await query.order('performed_on', { ascending: false }).order('completed_at', { ascending: false }).limit(50)) ?? []
  const last = rows[0]
  if (!last) return null
  const sets = rows
    .filter((r) => r.session_exercise_id === last.session_exercise_id)
    .map(({ set_number, load_kg, reps }) => ({ set_number, load_kg, reps }))
    .sort((a, b) => a.set_number - b.set_number)
  return { performed_on: last.performed_on, sets, cardio: null }
}

export async function getE1rmHistory(exerciseId: number, from: string | null, to: string | null) {
  return (
    unwrap(
      await supabase.rpc('get_exercise_e1rm_history', { p_exercise_id: exerciseId, p_from: from ?? undefined, p_to: to ?? undefined }),
    ) ?? []
  )
}

export async function setFavorite(exerciseId: number, favorite: boolean): Promise<void> {
  if (favorite) {
    const result = await supabase.from('exercise_favorites').insert({ exercise_id: exerciseId })
    if (result.error && result.error.code !== '23505') throw result.error
  } else {
    unwrap(await supabase.from('exercise_favorites').delete().eq('exercise_id', exerciseId))
  }
}

export async function getExercise(id: number): Promise<Exercise | null> {
  return unwrap(await supabase.from('exercises').select('*').eq('id', id).maybeSingle())
}
