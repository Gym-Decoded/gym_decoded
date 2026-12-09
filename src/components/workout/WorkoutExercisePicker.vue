<script setup lang="ts">
import WorkoutSelectionRow from './WorkoutSelectionRow.vue'

export interface PickerExercise {
  id: string
  name: string
  /** Body part and equipment line, e.g. "Nohy · vlastní váha". */
  description: string
  muscleGroup?: string
}

defineProps<{
  label: string
  exercises: readonly PickerExercise[]
  selectedIds: ReadonlySet<string>
}>()

const emit = defineEmits<{ toggle: [id: string, selected: boolean] }>()
</script>

<template>
  <section class="workout-exercise-picker" :aria-label="label">
    <ul class="workout-exercise-picker__items">
      <li v-for="exercise in exercises" :key="exercise.id">
        <WorkoutSelectionRow
          :name="exercise.name"
          :description="exercise.description"
          :muscle-group="exercise.muscleGroup"
          :selected="selectedIds.has(exercise.id)"
          @update:selected="emit('toggle', exercise.id, $event)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.workout-exercise-picker {
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: var(--radius-md);
  background: var(--color-white);
  overflow: hidden;
}

.workout-exercise-picker__items {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
