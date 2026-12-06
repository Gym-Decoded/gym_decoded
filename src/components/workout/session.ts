import { computed, ref, watch, type Ref } from 'vue'
import { getPreviousPerformance, type PreviousPerformance, type SessionExercise } from '../../lib/api/workouts'
import { useSession } from '../../lib/session'
import { readUserItem, writeUserItem } from '../../lib/storage'

/** A ref kept in the user's storage under `key`; a new key loads its saved value or `fallback()`. */
export function usePersistedRef<T>(key: () => string | null, fallback: () => T): Ref<T> {
  const { userId } = useSession()
  const value = ref(fallback()) as Ref<T>
  watch(key, (name) => {
    value.value = (name ? readUserItem<T>(userId.value ?? undefined, name) : null) ?? fallback()
  }, { immediate: true })
  watch(value, (current) => {
    const name = key()
    if (name) writeUserItem(userId.value ?? undefined, name, current)
  })
  return value
}

/** Rest between sets, stored as an absolute end time so sleeping devices and reloads show the right remaining time. */
export function useRestTimer(sessionId: () => number | undefined, now: Readonly<Ref<number>>) {
  const endsAt = usePersistedRef<number | null>(() => {
    const id = sessionId()
    return id ? `rest-${id}` : null
  }, () => null)
  const remaining = computed(() => (endsAt.value ? Math.max(0, (endsAt.value - now.value) / 1000) : 0))
  watch(remaining, (left, before) => {
    if (before > 0 && left === 0) {
      endsAt.value = null
      navigator.vibrate?.(200)
    }
  })

  return {
    remaining,
    start: (seconds: number) => (endsAt.value = Date.now() + seconds * 1000),
    skip: () => (endsAt.value = null),
  }
}

/** What the user did last time in the current exercise, loaded once per session exercise. */
export function usePreviousPerformance(current: Readonly<Ref<SessionExercise | null>>, exercises: Readonly<Ref<SessionExercise[]>>) {
  const loaded = ref<Record<number, PreviousPerformance | null>>({})
  watch(
    () => current.value?.id,
    async (id) => {
      const exercise = current.value
      if (id == null || !exercise || exercise.exercise_id == null || id in loaded.value) return
      const own = exercises.value.map((e) => e.id)
      const result = await getPreviousPerformance(exercise.exercise_id, exercise.kind, own).catch(() => undefined)
      if (result !== undefined) loaded.value = { ...loaded.value, [id]: result }
    },
    { immediate: true },
  )
  const previous = computed(() => (current.value ? loaded.value[current.value.id] : undefined))
  const nextSetNumber = computed(() => (current.value?.sets.at(-1)?.set_number ?? 0) + 1)
  const previousSet = computed(() => previous.value?.sets.find((set) => set.set_number === nextSetNumber.value) ?? null)
  return { previous, nextSetNumber, previousSet }
}
