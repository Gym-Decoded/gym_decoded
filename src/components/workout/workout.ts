export interface WorkoutExerciseItem {
  id: string
  name: string
  /** Body part and equipment line shown in the selection mode, e.g. "Nohy · vlastní váha". */
  description?: string
  sets: number
  restSeconds: number
  /** Whether the exercise is picked in the selection mode. */
  selected?: boolean
  /** Cardio items are rendered through the list's `cardio` slot, keeping their place in the routine. */
  kind?: 'strength' | 'cardio'
}

/** Illustrative routine from the Figma design. */
export const SAMPLE_EXERCISES: WorkoutExerciseItem[] = [
  { id: 'squat', name: 'Dřep', description: 'Nohy · vlastní váha', sets: 3, restSeconds: 90, selected: true },
  { id: 'push-up', name: 'Kliky', description: 'Hrudník · vlastní váha', sets: 3, restSeconds: 90, selected: true },
  { id: 'pull-up', name: 'Přítahy', description: 'Záda · hrazda', sets: 3, restSeconds: 90, selected: true },
  { id: 'calf-raise', name: 'Výpony lýtek', description: 'Vlastní cvik · lýtka', sets: 3, restSeconds: 90, selected: true },
]

/** Body-part filter options shown in the Figma menu. */
export const BODY_PARTS = ['Všechny partie', 'Nohy', 'Hrudník', 'Záda']

export const DEFAULT_SETS_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1)

/** Upper bound of workout_exercises.rest_seconds in the database. */
export const REST_MAX_SECONDS = 900

/** 0 s = the user rests between sets as long as they want; the session starts no timer. */
export function restLabel(seconds: number): string {
  return seconds === 0 ? 'vlastní' : `${seconds} s`
}

/** Keeps the current value selectable even when it is not one of the preset options. */
export function withValue(options: number[], value: number): number[] {
  return options.includes(value) ? options : [...options, value].sort((a, b) => a - b)
}

/** Czech day count: 1 den, 2–4 dny, 0 / 5+ dní. */
export function formatDays(count: number): string {
  if (count === 1) return '1 den'
  return `${count} ${count >= 2 && count <= 4 ? 'dny' : 'dní'}`
}
