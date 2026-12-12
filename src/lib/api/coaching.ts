import { supabase } from '../../utils/supabase'
import { unwrap } from '../errors'
import type { MealType } from '../nutrition'

export type CoachingAccess = 'none' | 'read' | 'write'
export type CoachingAction = 'accept' | 'decline' | 'cancel' | 'end'

export interface CoachingPermissions {
  workouts: CoachingAccess
  nutrition: CoachingAccess
  share_weight: boolean
}

export interface CoachingPerson {
  username: string
  display_name: string
  avatar_url: string | null
}

export interface CoachingRelationship extends CoachingPerson, CoachingPermissions {
  id: string
  created_at: string
  accepted_at: string | null
}

export interface CoachSearchResult extends CoachingPerson {
  id: string
  status: 'available' | 'pending' | 'accepted'
}

export interface CoachingOverview {
  enabled: boolean
  clients: CoachingRelationship[]
  incoming: CoachingRelationship[]
  coaches: CoachingRelationship[]
  outgoing: CoachingRelationship[]
}

export interface CoachingFood {
  id: number
  meal: MealType
  name: string
  group_name: string | null
  amount: number
  base_unit: 'g' | 'ml'
  source: string
  energy_kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

export interface CoachingWorkout {
  id: number
  name: string
  status: 'completed' | 'aborted'
  duration_seconds: number
  exercises: {
    id: number
    name: string
    skipped: boolean
    sets: { id: number; set_number: number; load_kg: number; reps: number }[]
    cardio: { duration_seconds: number; distance_km: number | null } | null
  }[]
}

export interface CoachingDay {
  client: CoachingPerson
  client_today: string
  workouts_access: CoachingAccess
  nutrition_access: CoachingAccess
  workouts: CoachingWorkout[] | null
  nutrition: CoachingFood[] | null
}

interface WeightMeasurement {
  day: string
  weight_kg: number
}

export interface CoachingProgress {
  from: string
  to: string
  weight: { latest: WeightMeasurement | null; series: WeightMeasurement[] } | null
  workouts: { completed: number; duration_seconds: number; sets: number } | null
  nutrition: {
    logged_days: number
    average_kcal: number | null
    average_protein_g: number | null
    average_carbs_g: number | null
    average_fat_g: number | null
  } | null
}

export interface CoachingExerciseInput {
  exercise_id: number
  sets: { load_kg: number; reps: number }[]
}

export async function getCoaching() {
  return unwrap(await supabase.rpc('get_coaching'))
}

export async function setCoachMode(enabled: boolean) {
  return unwrap(await supabase.rpc('set_coach_mode', { p_enabled: enabled }))
}

export async function findCoach(username: string) {
  return unwrap(await supabase.rpc('find_coach', { p_username: username }))
}

export async function requestCoaching(coachId: string) {
  return unwrap(await supabase.rpc('request_coaching', { p_coach_id: coachId }))
}

export async function updateCoaching(id: string, action: CoachingAction) {
  return unwrap(await supabase.rpc('update_coaching', {
    p_relationship_id: id,
    p_action: action,
  }))
}

export async function setCoachingPermissions(id: string, permissions: CoachingPermissions) {
  return unwrap(await supabase.rpc('set_coaching_permissions', {
    p_relationship_id: id,
    p_workouts: permissions.workouts,
    p_nutrition: permissions.nutrition,
    p_share_weight: permissions.share_weight,
  }))
}

export async function getCoachingDay(id: string, day: string) {
  return unwrap(await supabase.rpc('get_coaching_day', { p_relationship_id: id, p_day: day }))
}

export async function getCoachingProgress(id: string, days: number) {
  return unwrap(await supabase.rpc('get_coaching_progress', { p_relationship_id: id, p_days: days }))
}

export async function logCoachingFood(requestId: string, id: string, day: string, meal: MealType, foodId: number, quantity: number) {
  return unwrap(await supabase.rpc('log_coaching_food', {
    p_relationship_id: id,
    p_day: day,
    p_meal: meal,
    p_food_id: foodId,
    p_quantity: quantity,
    p_request_id: requestId,
  }))
}

export async function logCoachingWorkout(
  requestId: string, id: string, day: string, name: string, minutes: number, exercises: CoachingExerciseInput[],
) {
  return unwrap(await supabase.rpc('log_coaching_workout', {
    p_relationship_id: id,
    p_day: day,
    p_name: name,
    p_minutes: minutes,
    p_exercises: exercises.map(({ exercise_id, sets }) => ({ exercise_id, sets })),
    p_request_id: requestId,
  }))
}
