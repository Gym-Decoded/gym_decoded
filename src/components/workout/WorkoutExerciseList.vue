<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue'
import WorkoutRoutineRow from './WorkoutRoutineRow.vue'
import WorkoutSelectionRow from './WorkoutSelectionRow.vue'
import { DEFAULT_REST_OPTIONS, DEFAULT_SETS_OPTIONS, SAMPLE_EXERCISES, type WorkoutExerciseItem } from './workout'

withDefaults(
  defineProps<{
    /** Figma `Režim`: Sestava = editable routine, Výběr = pick exercises, Přehled = read-only routine. */
    mode?: 'routine' | 'selection' | 'overview'
    label?: string
    setsOptions?: number[]
    restOptions?: number[]
  }>(),
  {
    mode: 'routine',
    label: 'Seznam cviků',
    setsOptions: () => DEFAULT_SETS_OPTIONS,
    restOptions: () => DEFAULT_REST_OPTIONS,
  },
)

const exercises = defineModel<WorkoutExerciseItem[]>('exercises', {
  default: () => SAMPLE_EXERCISES.map((exercise) => ({ ...exercise })),
})

const list = useTemplateRef('list')
const empty = useTemplateRef('empty')

function update(id: string, patch: Partial<WorkoutExerciseItem>) {
  exercises.value = exercises.value.map((exercise) => (exercise.id === id ? { ...exercise, ...patch } : exercise))
}

async function remove(id: string, index: number) {
  exercises.value = exercises.value.filter((exercise) => exercise.id !== id)
  await nextTick()

  const rows = list.value?.children
  const nextButton = rows?.[Math.min(index, rows.length - 1)]?.querySelector('button')
  const focusTarget = nextButton ?? empty.value
  focusTarget?.focus()
}
</script>

<template>
  <section class="workout-exercise-list" :aria-label="label">
    <div v-if="mode !== 'selection'" class="workout-exercise-list__header text-body-xs-semibold" aria-hidden="true">
      <span class="workout-exercise-list__column workout-exercise-list__column--name">Cvik</span>
      <span class="workout-exercise-list__column workout-exercise-list__column--sets">Série</span>
      <span class="workout-exercise-list__column workout-exercise-list__column--rest">Pauza</span>
      <span v-if="mode === 'routine'" class="workout-exercise-list__column--remove"></span>
    </div>
    <p v-if="mode === 'routine' && exercises.length === 0" ref="empty" class="workout-exercise-list__empty text-body-sm" tabindex="-1">
      Zatím žádné cviky
    </p>
    <ul v-else ref="list" class="workout-exercise-list__items">
      <li v-for="(exercise, index) in exercises" :key="exercise.id">
        <slot v-if="exercise.kind === 'cardio' && $slots.cardio" name="cardio" :exercise="exercise" :index="index" />
        <WorkoutSelectionRow
          v-else-if="mode === 'selection'"
          :name="exercise.name"
          :description="exercise.description"
          :selected="exercise.selected ?? false"
          @update:selected="update(exercise.id, { selected: $event })"
        />
        <WorkoutRoutineRow
          v-else
          :name="exercise.name"
          :readonly="mode === 'overview'"
          :sets-options="setsOptions"
          :rest-options="restOptions"
          :sets="exercise.sets"
          :rest-seconds="exercise.restSeconds"
          @update:sets="update(exercise.id, { sets: $event })"
          @update:rest-seconds="update(exercise.id, { restSeconds: $event })"
          @remove="remove(exercise.id, index)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.workout-exercise-list {
  --workout-exercise-remove-size: 44px;
  --workout-exercise-remove-gap: 6px;
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: var(--radius-md);
  background: var(--color-white);
  overflow: hidden;
}

/* Column offsets mirror WorkoutRoutineRow so headings align with the values below. */
.workout-exercise-list__header {
  display: flex;
  height: 42px;
  padding: 13px var(--space-lg) 0;
  border-bottom: 1px solid var(--color-neutral-main);
  color: var(--color-primary-800);
  white-space: nowrap;
}

.workout-exercise-list__column--name {
  flex: 1 1 0;
  min-width: 0;
}

.workout-exercise-list__column--sets {
  flex-shrink: 0;
  width: 72px;
  margin-left: var(--space-sm);
  padding-left: var(--space-md);
}

.workout-exercise-list__column--rest {
  flex-shrink: 0;
  width: 93px;
  margin-left: 6px;
  padding-left: var(--space-md);
}

.workout-exercise-list__column--remove {
  flex: 0 0 var(--workout-exercise-remove-size);
  margin-left: var(--workout-exercise-remove-gap);
}

.workout-exercise-list__empty {
  padding: var(--space-lg);
  color: var(--color-neutral-900);
}

.workout-exercise-list__empty:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

.workout-exercise-list__items {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
