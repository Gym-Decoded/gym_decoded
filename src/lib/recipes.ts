import type { Json } from '../types/database'
import { num, parseDecimal } from './format'

export const MAX_RECIPE_INGREDIENTS = 50

export interface RecipeIngredient {
  food_id: number
  name: string
  unit: 'g' | 'ml'
  quantity: number
  nutrients: Record<string, number>
}

export interface ImportedRecipe {
  name: string
  servings: number | null
  ingredients: string[]
  sourceUrl: string
}

export function numericNutrients(nutrients: Json): Record<string, number> {
  if (!nutrients || typeof nutrients !== 'object' || Array.isArray(nutrients)) return {}
  return Object.fromEntries(Object.entries(nutrients).filter((entry): entry is [string, number] =>
    typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= 0,
  ))
}

export function recipeNutrients(ingredients: RecipeIngredient[], servings: number): Record<string, number> {
  const first = ingredients[0]
  if (!first || servings <= 0) return {}
  return Object.fromEntries(Object.keys(first.nutrients).flatMap((code) => {
    if (!ingredients.every((item) => Object.hasOwn(item.nutrients, code))) return []
    const total = ingredients.reduce((sum, item) => sum + item.nutrients[code]! * item.quantity, 0)
    return [[code, total / (100 * servings)]]
  }))
}

export function recipeAmount(input: string, limit: number): number | null {
  const amount = parseDecimal(input)
  if (amount === null || amount < 0.01 || amount > limit || Math.round(amount * 100) / 100 !== amount) return null
  return amount
}

export function recipePortions(servings: number): string {
  return `${num(servings, 2)} ${servings > 4 && Number.isInteger(servings) ? 'porcí' : 'porce'}`
}

/** Use metric amounts when explicit. Keep the original text so other units can be reviewed and converted. */
export function importedIngredient(text: string): { query: string; quantity: string; unit?: 'g' | 'ml' } {
  const metric = text.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|dl|l)\s+(.+)$/i)
  if (metric) {
    const unit = metric[2]!.toLowerCase()
    const multiplier = unit === 'kg' || unit === 'l' ? 1000 : unit === 'dl' ? 100 : 1
    const quantity = Math.round(Number(metric[1]!.replace(',', '.')) * multiplier * 100) / 100
    return { query: metric[3]!, quantity: String(quantity).replace('.', ','), unit: unit.endsWith('g') ? 'g' : 'ml' }
  }
  return { query: text.replace(/^[\d\s.,/½¼¾⅓⅔⅛–-]+/, ''), quantity: '' }
}
