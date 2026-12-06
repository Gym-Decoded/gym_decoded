import { computed } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { isIsoDate } from './dates'
import { parseMeal, type MealType } from './nutrition'
import { useSession } from './session'

/** Day and meal a logging screen writes to, read from `?den=` and `?cast=`. */
export function useLoggingContext() {
  const route = useRoute()
  const { today } = useSession()
  return {
    day: computed(() => (isIsoDate(route.query.den) ? route.query.den : today())),
    meal: computed(() => parseMeal(route.query.cast)),
  }
}

export function logRoute(path: string, day: string, meal: MealType | null, extra: Record<string, string | undefined> = {}): RouteLocationRaw {
  return { path, query: { den: day, cast: meal ?? undefined, ...extra } }
}

/** Today's diary keeps a clean URL. */
export function diaryRoute(day: string, today: string): RouteLocationRaw {
  return { path: '/denik', query: day === today ? {} : { den: day } }
}
