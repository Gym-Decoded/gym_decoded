import type { Database, Json } from '../types/database'
import { parseDecimal } from './format'

export type MealType = Database['public']['Enums']['meal_type']

export const MEALS: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Snídaně',
  lunch: 'Oběd',
  dinner: 'Večeře',
  snack: 'Svačiny',
}

/** Slice and legend colour of each meal in the nutrition statistics. */
export const MEAL_COLORS: Record<MealType, string> = {
  breakfast: 'var(--color-primary-900)',
  lunch: 'var(--color-primary-main)',
  dinner: 'var(--color-primary-400)',
  snack: 'var(--color-primary-100)',
}

export function parseMeal(value: unknown): MealType | null {
  return MEALS.find((meal) => meal === value) ?? null
}

/** Keys follow the `*_g` columns: `protein_g`, `carbs_g`, `fat_g`. */
export type Macro = 'protein' | 'carbs' | 'fat'

export const MACROS: readonly Macro[] = ['protein', 'carbs', 'fat']

export const MACRO_LABELS: Record<Macro, string> = {
  protein: 'Protein',
  carbs: 'Sacharidy',
  fat: 'Tuky',
}

export const MACRO_COLORS: Record<Macro, string> = {
  protein: 'var(--color-nutrient-proteins)',
  carbs: 'var(--color-nutrient-carbs)',
  fat: 'var(--color-nutrient-fats)',
}

const KCAL_PER_GRAM: Record<Macro, number> = { protein: 4, carbs: 4, fat: 9 }

/**
 * Nutrients with their own form field, daily target and diary row (Open Food Facts codes); any other nutrient
 * appears only among the additional nutrients.
 */
export const KEY_NUTRIENTS = [
  { code: 'energy-kcal', label: 'Energie', unit: 'kcal', target: 'energy_kcal' },
  { code: 'proteins', label: 'Bílkoviny', unit: 'g', target: 'protein_g' },
  { code: 'carbohydrates', label: 'Sacharidy', unit: 'g', target: 'carbs_g' },
  { code: 'sugars', label: 'z toho cukry', unit: 'g', target: 'sugars_g' },
  { code: 'fat', label: 'Tuky', unit: 'g', target: 'fat_g' },
  { code: 'saturated-fat', label: 'z toho nasycené', unit: 'g', target: 'saturated_fat_g' },
  { code: 'fiber', label: 'Vláknina', unit: 'g', target: 'fiber_g' },
  { code: 'salt', label: 'Sůl', unit: 'g', target: 'salt_g' },
] as const

export const QUICK_NUTRIENT_FIELDS = KEY_NUTRIENTS.filter(({ code }) =>
  ['energy-kcal', 'proteins', 'carbohydrates', 'fat'].includes(code),
)

export function quickNutritionDraft(nutrients?: Json): Record<string, string> {
  const values = nutrients && typeof nutrients === 'object' && !Array.isArray(nutrients) ? nutrients : {}
  return Object.fromEntries(QUICK_NUTRIENT_FIELDS.map(({ code }) => {
    const value = values[code]
    return [code, typeof value === 'number' ? String(value).replace('.', ',') : '']
  }))
}

export function parseQuickNutrition(draft: Record<string, string>): Record<string, number> | null {
  const values: Record<string, number> = {}
  for (const { code } of QUICK_NUTRIENT_FIELDS) {
    const text = draft[code]?.trim() ?? ''
    if (!text && code !== 'energy-kcal') continue
    const value = parseDecimal(text)
    if (value == null || value < 0) return null
    values[code] = value
  }
  return values
}

export function macroCalories(grams: Record<'protein_g' | 'carbs_g' | 'fat_g', number>): Record<Macro, number> {
  return {
    protein: Number(grams.protein_g) * KCAL_PER_GRAM.protein,
    carbs: Number(grams.carbs_g) * KCAL_PER_GRAM.carbs,
    fat: Number(grams.fat_g) * KCAL_PER_GRAM.fat,
  }
}
