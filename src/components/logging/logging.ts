export type LoggingMeal = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export const MEAL_LABELS: Record<LoggingMeal, string> = {
  breakfast: 'Snídaně',
  lunch: 'Oběd',
  dinner: 'Večeře',
  snack: 'Svačiny',
}

export const MEALS = Object.keys(MEAL_LABELS) as LoggingMeal[]

export type FoodSelectorType = 'food' | 'drink'

export interface FoodSelectorItem {
  id: string
  name: string
  /** Portion and energy line, e.g. "150 g · 146 kcal". */
  detail: string
}

/** Illustrative "frequently logged" items from the Figma design. */
export const SAMPLE_ITEMS: Record<FoodSelectorType, FoodSelectorItem[]> = {
  food: [
    { id: 'greek-yogurt', name: 'Řecký jogurt', detail: '150 g · 146 kcal' },
    { id: 'wholegrain-bread', name: 'Celozrnný chléb', detail: '1 krajíc · 50 g · 118 kcal' },
    { id: 'boiled-egg', name: 'Vejce vařené', detail: '1 kus · 60 g · 93 kcal' },
    { id: 'apple', name: 'Jablko', detail: '1 kus · 150 g · 78 kcal' },
  ],
  drink: [
    { id: 'still-water', name: 'Voda neperlivá', detail: '250 ml · 0 kcal' },
    { id: 'coffee-with-milk', name: 'Káva s mlékem', detail: '200 ml · 24 kcal' },
    { id: 'unsweetened-tea', name: 'Čaj neslazený', detail: '250 ml · 0 kcal' },
    { id: 'orange-juice', name: 'Pomerančový džus', detail: '200 ml · 90 kcal' },
  ],
}

const decimalFormat = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Formats a number with one decimal place and a Czech decimal comma (72.3 → "72,3"). */
export function formatDecimal(value: number): string {
  return decimalFormat.format(value)
}
