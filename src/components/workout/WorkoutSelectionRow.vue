<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import WorkoutMuscleIcon from './WorkoutMuscleIcon.vue'

defineProps<{
  name: string
  description: string
  muscleGroup?: string
}>()

const selected = defineModel<boolean>('selected', { default: true })
</script>

<template>
  <div class="workout-selection-row">
    <WorkoutMuscleIcon :muscle-group="muscleGroup" />
    <div class="workout-selection-row__text">
      <p class="workout-selection-row__name text-body-md-semibold">{{ name }}</p>
      <p v-if="description" class="workout-selection-row__description text-body-xs">{{ description }}</p>
    </div>
    <button
      type="button"
      class="workout-selection-row__toggle"
      :class="{ 'workout-selection-row__toggle--on': selected }"
      :aria-label="`Vybrat cvik ${name}`"
      :aria-pressed="selected"
      @click="selected = !selected"
    >
      <AppIcon :name="selected ? 'check' : 'plus'" />
    </button>
  </div>
</template>

<style scoped>
.workout-selection-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: 10px var(--space-lg) 9px;
  border-bottom: 1px solid var(--color-neutral-300);
}

.workout-selection-row__text {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding-top: 1px;
}

.workout-selection-row__name {
  color: var(--color-black-800);
  overflow-wrap: anywhere;
}

.workout-selection-row__description {
  color: var(--color-neutral-900);
}

.workout-selection-row__toggle {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
  color: var(--color-black-800);
  cursor: pointer;
}

.workout-selection-row__toggle--on {
  color: var(--color-primary-main);
}
</style>
