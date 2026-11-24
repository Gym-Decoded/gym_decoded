import type { Database } from '../../types/database'

export type NutritionStatsDay = Database['public']['Functions']['get_nutrition_stats']['Returns'][number]

export function macroCalories(day: Pick<NutritionStatsDay, 'protein_g' | 'fat_g' | 'carbs_g'>) {
  return { protein: Number(day.protein_g) * 4, fat: Number(day.fat_g) * 9, carbs: Number(day.carbs_g) * 4 }
}

/** A single daily record in a statistics chart. `date` is an ISO calendar date (YYYY-MM-DD). */
export interface ChartPoint {
  date: string
  value: number
}

/** Inputs shown in the e1RM record detail (actual load, repetitions and the Brzycki result). */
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

const numberFormat = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 })

/** Czech number with at most one decimal place, e.g. 72.4 → "72,4", 20 → "20". */
export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

export function formatKg(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : `${formatNumber(value)} kg`
}

function parseIsoParts(iso: string): [number, number, number] {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return [y ?? 1970, m ?? 1, d ?? 1]
}

/** Days since epoch for an ISO date – timezone independent. */
export function isoToDayNumber(iso: string): number {
  const [y, m, d] = parseIsoParts(iso)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

export function dayNumberToIso(day: number): string {
  return new Date(Math.round(day) * 86_400_000).toISOString().slice(0, 10)
}

/** "2026-11-07" → "7. 11. 2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = parseIsoParts(iso)
  return `${d}. ${m}. ${y}`
}

/** "2026-11-07" → "7. 11." */
export function formatDayMonth(iso: string): string {
  const [, m, d] = parseIsoParts(iso)
  return `${d}. ${m}.`
}

/**
 * Brzycki estimated one-rep max: load × 36 / (37 − reps).
 * Valid only for a positive known load and 1–36 whole repetitions; returns null otherwise.
 */
export function brzyckiE1rm(loadKg: number, reps: number): number | null {
  if (!(loadKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > 36) return null
  return (loadKg * 36) / (37 - reps)
}
