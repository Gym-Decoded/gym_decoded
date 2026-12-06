import type { Database } from '../types/database'

export type Goal = Database['public']['Enums']['user_goal']
export type Activity = Database['public']['Enums']['activity_level']
export type Planning = Database['public']['Enums']['meal_planning_frequency']
export type Sex = Database['public']['Enums']['sex']

export const MAX_GOALS = 3

export const GOALS: { value: Goal; label: string }[] = [
  { value: 'lose_weight', label: 'Zhubnout' },
  { value: 'maintain_weight', label: 'Udržet váhu' },
  { value: 'gain_weight', label: 'Přibrat' },
  { value: 'build_muscle', label: 'Nabrat svaly' },
  { value: 'improve_diet', label: 'Jíst zdravěji' },
  { value: 'plan_meals', label: 'Plánovat jídla' },
  { value: 'manage_stress', label: 'Zvládat stres' },
  { value: 'stay_active', label: 'Zůstat aktivní' },
]

export const ACTIVITIES: { value: Activity; label: string; description: string }[] = [
  { value: 'sedentary', label: 'Převážně sedím', description: 'Kancelář, málo pohybu během dne' },
  { value: 'light', label: 'Lehce aktivní', description: 'Chůze, občasný sport' },
  { value: 'active', label: 'Aktivní', description: 'Pravidelný trénink nebo práce na nohou' },
  { value: 'very_active', label: 'Velmi aktivní', description: 'Fyzicky náročná práce nebo denní trénink' },
]

export const PLANNING: { value: Planning; label: string }[] = [
  { value: 'never', label: 'Nikdy' },
  { value: 'rarely', label: 'Zřídka' },
  { value: 'sometimes', label: 'Občas' },
  { value: 'often', label: 'Často' },
  { value: 'always', label: 'Vždy' },
]

export const SEXES: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Žena' },
  { value: 'male', label: 'Muž' },
]

const regionNames = new Intl.DisplayNames('cs', { type: 'region', fallback: 'none' })
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

/** Every ISO 3166 region the browser can name in Czech, sorted by name. */
export const COUNTRIES: { value: string; label: string }[] = letters
  .flatMap((first) => letters.flatMap((second) => {
    const value = first + second
    const label = regionNames.of(value)
    return label ? [{ value, label }] : []
  }))
  .sort((a, b) => a.label.localeCompare(b.label, 'cs'))
