import { supabase } from '../../utils/supabase'
import type { Database, Tables } from '../../types/database'
import { unwrap } from '../errors'

export type Exercise = Tables<'exercises'>
export type MuscleGroup = Tables<'muscle_groups'>
export type SessionStatus = Database['public']['Enums']['workout_session_status']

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

export interface PlanExercise {
  exercise_id: number
  name: string
  muscle_group: string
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
  sets: SessionSet[]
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
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
  return unwrap(await supabase.from('exercises').insert(input).select().single())
}

export async function updateExercise(id: number, input: Partial<ExerciseInput> & { archived_at?: string | null }): Promise<Exercise> {
  return unwrap(await supabase.from('exercises').update(input).eq('id', id).select().single())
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
      .select('exercise_id, sets, rest_seconds, position, exercises(name, muscle_group)')
      .eq('workout_id', id)
      .order('position')
      .order('id'),
  )
  const exercises: PlanExercise[] = (rows ?? []).map((r) => ({
    exercise_id: r.exercise_id,
    name: r.exercises?.name ?? 'Cvik',
    muscle_group: r.exercises?.muscle_group ?? '',
    sets: r.sets,
    rest_seconds: r.rest_seconds,
  }))
  return { workout, exercises }
}

export async function saveWorkout(requestId: string, id: number | null, name: string, exercises: PlanExercise[]): Promise<number> {
  return unwrap(
    await supabase.rpc('save_workout', {
      // JSON null creates a new routine; the generated type does not model nullable SQL arguments.
      p_workout_id: id as number,
      p_name: name,
      p_exercises: exercises.map((e) => ({ exercise_id: e.exercise_id, sets: e.sets, rest_seconds: e.rest_seconds })),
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

export async function updateSet(id: number, loadKg: number, reps: number): Promise<void> {
  unwrap(await supabase.from('workout_sets').update({ load_kg: loadKg, reps }).eq('id', id))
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
