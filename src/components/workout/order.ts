import { computed, type Ref } from 'vue'
import type { SessionExercise } from '../../lib/api/workouts'
import { usePersistedRef } from './session'

interface WorkoutSlot {
  exerciseId: number
  setNumber?: number
  skipped?: boolean
}

export interface WorkoutStep {
  key: string
  exercise: SessionExercise
  slot: WorkoutSlot
  done: boolean
  skipped: boolean
  canSplit: boolean
}

export function useWorkoutOrder(exercises: Readonly<Ref<SessionExercise[]>>, sessionId: () => number | undefined) {
  const saved = usePersistedRef<WorkoutSlot[] | null>(() => {
    const id = sessionId()
    return id == null ? null : `workout-order-${id}`
  }, () => null)
  const slots = computed<WorkoutSlot[]>(() => saved.value ?? exercises.value.map(({ id }) => ({ exerciseId: id })))
  const steps = computed(() => {
    const byId = new Map(exercises.value.map((exercise) => [exercise.id, exercise]))
    const result: WorkoutStep[] = []
    const unfinished = new Set<number>()
    const lastHandled = new Map<number, WorkoutStep>()

    for (const slot of slots.value) {
      const exercise = byId.get(slot.exerciseId)
      if (!exercise) continue
      const { id, kind, completed_at, planned_sets, sets } = exercise
      const setNumber = slot.setNumber
      const logged = setNumber != null && sets.some((set) => set.set_number === setNumber)
      const done = !!completed_at || logged || !!slot.skipped
      const skipped = setNumber == null ? exercise.skipped : !logged && done
      const loggedPlanned = sets.filter((set) => set.set_number <= planned_sets).length
      const step = {
        key: setNumber == null ? String(id) : `${id}:${setNumber}`,
        exercise,
        slot,
        done,
        skipped,
        canSplit: kind === 'strength' && !done && setNumber == null && planned_sets - loggedPlanned > 1,
      }
      result.push(step)
      if (!done) unfinished.add(id)
      if (setNumber != null && !completed_at && done) lastHandled.set(id, step)
    }

    // Keep a step available to retry if the exercise's completion write failed after its last set.
    for (const [id, step] of lastHandled) {
      if (!unfinished.has(id)) step.done = false
    }
    return result
  })

  const movable = computed(() => steps.value.filter(({ exercise, slot, done, skipped }) =>
    exercise.kind === 'strength' && !done && !skipped &&
    (slot.setNumber == null || !exercise.sets.some((set) => set.set_number === slot.setNumber)),
  ))

  function move(step: WorkoutStep, direction: -1 | 1) {
    const index = movable.value.indexOf(step)
    const target = movable.value[index + direction]
    if (index < 0 || !target) return
    const reordered = [...slots.value]
    reordered[reordered.indexOf(step.slot)] = target.slot
    reordered[slots.value.indexOf(target.slot)] = step.slot
    saved.value = reordered
  }

  function split(step: WorkoutStep) {
    if (!step.canSplit) return
    const { id, planned_sets, sets } = step.exercise
    const numbers = new Set(Array.from({ length: planned_sets }, (_, index) => index + 1))
    for (const set of sets) numbers.add(set.set_number)
    saved.value = slots.value.flatMap((slot) => slot === step.slot
      ? [...numbers].map((setNumber) => ({ exerciseId: id, setNumber }))
      : [slot])
  }

  function skip(step: WorkoutStep) {
    saved.value = slots.value.map((slot) => slot === step.slot ? { ...slot, skipped: true } : slot)
  }

  function readyToComplete(exercise: SessionExercise) {
    const splitSlots = slots.value.filter((slot) => slot.exerciseId === exercise.id && slot.setNumber != null)
    return !exercise.completed_at && splitSlots.length > 0 && splitSlots.every((slot) =>
      slot.skipped || exercise.sets.some((set) => set.set_number === slot.setNumber),
    )
  }

  function clear() {
    saved.value = null
  }

  return { steps, movable, move, split, skip, readyToComplete, clear }
}
