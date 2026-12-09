<script setup lang="ts">
import muscleIconsUrl from '../../assets/muscle-groups.svg?no-inline'

defineProps<{ muscleGroup?: string }>()

const groups = new Set([
  'legs', 'glutes', 'calves', 'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'forearms', 'core', 'full_body', 'cardio',
])
</script>

<template>
  <span v-if="muscleGroup && groups.has(muscleGroup)" class="workout-muscle-icon" aria-hidden="true">
    <svg viewBox="0 0 32 32" focusable="false">
      <use :href="`${muscleIconsUrl}#${muscleGroup}`" width="32" height="32" />
    </svg>
  </span>
</template>

<style scoped>
.workout-muscle-icon {
  --workout-muscle-base: var(--color-neutral-main);
  display: grid;
  flex: none;
  place-items: center;
  width: var(--workout-muscle-size, 40px);
  height: var(--workout-muscle-size, 40px);
  padding: var(--space-sm);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  color: var(--color-primary-700);
}

.workout-muscle-icon svg {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
