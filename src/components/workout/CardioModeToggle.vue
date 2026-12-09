<script setup lang="ts">
import { CARDIO_MODE_LABELS, type CardioMode } from './cardio'

defineProps<{
  /** Accessible name of the radio group. */
  label: string
}>()

const mode = defineModel<CardioMode>({ required: true })

const MODES: CardioMode[] = ['stopwatch', 'timer']
</script>

<template>
  <div class="cardio-mode-toggle" role="radiogroup" :aria-label="label">
    <button
      v-for="m in MODES"
      :key="m"
      type="button"
      role="radio"
      class="cardio-mode-toggle__option text-body-sm-semibold"
      :class="{ 'cardio-mode-toggle__option--active': mode === m }"
      :aria-checked="mode === m"
      @click="mode = m"
    >
      {{ CARDIO_MODE_LABELS[m] }}
    </button>
  </div>
</template>

<style scoped>
.cardio-mode-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm);
  padding: var(--space-sm);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.cardio-mode-toggle__option {
  min-height: 40px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-neutral-900);
  cursor: pointer;
}

@media (prefers-reduced-motion: no-preference) {
  .cardio-mode-toggle__option {
    transition: background-color 180ms ease, color 180ms ease;
  }
}

.cardio-mode-toggle__option--active {
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}
</style>
