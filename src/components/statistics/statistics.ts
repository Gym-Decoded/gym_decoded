import type { Database } from '../../types/database'

export type NutritionStatsDay = Database['public']['Functions']['get_nutrition_stats']['Returns'][number]

/** A single daily record in a statistics chart. `date` is an ISO calendar date (YYYY-MM-DD). */
export interface ChartPoint {
  date: string
  value: number
}

/** Inputs shown in the e1RM record detail (actual load, repetitions and the server's Brzycki result). */
export interface E1rmRecordDetail {
  date: string
  loadKg: number
  reps: number
  e1rmKg: number | null
}

export interface ExerciseStatistics {
  id: string
  name: string
  lastLoadKg?: number | null
  lastReps?: number | null
  favorite?: boolean
  favoritePending?: boolean
}
