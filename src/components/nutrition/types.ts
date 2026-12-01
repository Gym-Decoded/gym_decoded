import type { RouteLocationRaw } from 'vue-router'

export type Macro = 'protein' | 'fat' | 'carb'

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type FoodItemState = 'default' | 'swipe' | 'deleted'

export interface MealItem {
  id: string | number
  name: string
  imageUrl?: string | null
  portion: string
  kcal: number
  detailTo?: RouteLocationRaw
}

export interface DiaryDay {
  date: string
  dateLabel: string
  label: string
  logged: boolean
}

export interface MacroDetailItem {
  label: string
  current: number
  goal: number | null
}

export interface MacroDetailGroup {
  macro: Macro
  title: string
  items: MacroDetailItem[]
  /** In the column layout, list the group across all columns instead of under its macro. */
  fullWidth?: boolean
}

export const MACRO_LABELS: Record<Macro, string> = {
  protein: 'Protein',
  fat: 'Tuky',
  carb: 'Sacharidy',
}

/** Share of `current` in `goal` as a percentage clamped to 0–100. */
export function progressPercent(current: number, goal: number): number {
  if (!(goal > 0)) return 0
  return Math.min(100, Math.max(0, (current / goal) * 100))
}

/** Flags a positive goal exceeded by 20% or more. */
export function isOverGoalThreshold(current: number, goal: number | null): boolean {
  return goal !== null && goal > 0 && current / goal >= 1.2 - Number.EPSILON
}
