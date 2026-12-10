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
  instructions: string
  sourceUrl: string | null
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

const FRACTIONS: Record<string, number> = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 }
const AMOUNT = String.raw`(?:\d+\s+\d+[/⁄]\d+|\d+[/⁄]\d+|(?:\d{1,3}(?:\s\d{3})+|\d+)(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔⅛⅜⅝⅞])?|[½¼¾⅓⅔⅛⅜⅝⅞])`
const UNITS: Record<string, [unit: 'g' | 'ml', multiplier: number]> = {
  kg: ['g', 1000], g: ['g', 1], dg: ['g', .1], dkg: ['g', 10], dag: ['g', 10], mg: ['g', .001], oz: ['g', 28.349523125], lb: ['g', 453.59237],
  l: ['ml', 1000], dl: ['ml', 100], cl: ['ml', 10], ml: ['ml', 1],
}
const METRIC = String.raw`(?:(?<packs>\d+)\s*(?:×|x|krát)\s*)?(?:(?:cca\.?|asi|about|approx\.?)\s+)?(?<amount>${AMOUNT})\s*(?<unit>${Object.keys(UNITS).join('|')})\.?(?![\p{L}\d])`
const LEADING_METRIC = new RegExp(`^${METRIC}\\s+(?<food>.+)$`, 'iu')
const ASIDE_METRIC = new RegExp(`\\(\\s*${METRIC}\\s*\\)`, 'iu')
const TRAILING_METRIC = new RegExp(`^(?<food>.+?)\\s+${METRIC}$`, 'iu')
const NON_METRIC_PREFIX = new RegExp(String.raw`^${AMOUNT}(?:\s*(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|ks|kus(?:y|ů)?|hrnek|hrnk\p{L}*|šálek|šálk\p{L}*|lži[čc]\p{L}*|[PČ]L|hrst\p{L}*|kelím\p{L}*|balen\p{L}*)\.?)?\s+(?:of\s+)?`, 'iu')

function amountValue(value: string) {
  const fraction = value.match(/(?:(\d+)\s+)?(\d+)[/⁄](\d+)$/)
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3])
  const symbol = value.at(-1)!
  if (Object.hasOwn(FRACTIONS, symbol)) return Number(value.slice(0, -1).replace(/\s/g, '')) + FRACTIONS[symbol]!
  return Number(value.replace(/\s/g, '').replace(',', '.'))
}

export function importedIngredient(text: string): { query: string; quantity: string; unit?: 'g' | 'ml' } {
  const line = text.trim()
  const leading = line.match(LEADING_METRIC)
  const aside = line.match(ASIDE_METRIC)
  const trailing = line.match(TRAILING_METRIC)
  const groups = (leading ?? aside ?? trailing)?.groups
  if (groups && !/\d\s*(?:[-–—/+]|až|to|nebo|or)\s*$/iu.test(trailing?.groups?.food ?? '')) {
    const [unit, multiplier] = UNITS[groups.unit!.toLowerCase()]!
    const quantity = Math.round(amountValue(groups.amount!) * Number(groups.packs ?? 1) * multiplier * 100) / 100
    const query = groups.food ?? line.replace(aside![0], ' ')
    return { query: ingredientName(query), quantity: Number.isFinite(quantity) && quantity > 0 ? String(quantity).replace('.', ',') : '', unit }
  }
  return { query: ingredientName(line), quantity: '' }
}

function ingredientName(value: string) {
  return value.trim().replace(NON_METRIC_PREFIX, '')
    .replace(/^(?:of|špetk\p{L}*|hrst\p{L}*|kelím\p{L}*|balen\p{L}*|pinch of)\s+/iu, '')
    .replace(/\s*(?:\(optional\)|\(podle potřeby\)|(?:k podávání|to serve|dle potřeby|podle chuti)\b).*$/iu, '')
    .replace(/\s*\((?:nebo|or)\s+[^)]+\)$/iu, '')
    .trim().replace(/\s+/g, ' ')
}
