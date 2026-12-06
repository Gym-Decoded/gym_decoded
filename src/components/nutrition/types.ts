import type { RouteLocationRaw } from 'vue-router'
import type { Macro } from '../../lib/nutrition'

export type FoodItemState = 'default' | 'swipe'

export interface MealItem {
  id: string | number
  name: string
  imageUrl?: string | null
  portion: string
  kcal: number
  detailTo?: RouteLocationRaw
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

/** Share of `current` in `goal` as a percentage clamped to 0–100. */
export function progressPercent(current: number, goal: number): number {
  if (!(goal > 0)) return 0
  return Math.min(100, Math.max(0, (current / goal) * 100))
}

/** Flags a positive goal exceeded by 20% or more. */
export function isOverGoalThreshold(current: number, goal: number | null): boolean {
  return goal !== null && goal > 0 && current / goal >= 1.2 - Number.EPSILON
}
