<script setup lang="ts">
import { computed, useId } from 'vue'
import { formatDays } from './workout'

const props = withDefaults(
  defineProps<{
    label?: string
    min?: number
    max?: number
  }>(),
  {
    label: 'Délka odpočtu',
    min: 1,
    max: 7,
  },
)

/** Recovery countdown length in days. */
const days = defineModel<number>({ default: 3 })

const id = useId()
const valueLabel = computed(() => formatDays(days.value))

function change(delta: 1 | -1) {
  days.value = Math.min(props.max, Math.max(props.min, days.value + delta))
}
</script>

<template>
  <div class="workout-recovery-length" role="group" :aria-labelledby="`${id}-label`">
    <p :id="`${id}-label`" class="workout-recovery-length__label text-body-sm-semibold">{{ label }}</p>
    <div class="workout-recovery-length__controls">
      <button
        type="button"
        class="workout-recovery-length__step text-heading-xs-m"
        aria-label="Odebrat den"
        :disabled="days <= min"
        @click="change(-1)"
      >
        −
      </button>
      <output class="workout-recovery-length__value text-heading-sm-m" aria-live="polite">{{ valueLabel }}</output>
      <button
        type="button"
        class="workout-recovery-length__step text-heading-xs-m"
        aria-label="Přidat den"
        :disabled="days >= max"
        @click="change(1)"
      >
        +
      </button>
    </div>
  </div>
</template>

<style scoped>
.workout-recovery-length {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  height: 108px;
  padding: 12px var(--space-lg) 22px;
  border-radius: var(--radius-md);
  background: var(--color-white);
}

.workout-recovery-length__label {
  color: var(--color-primary-800);
}

.workout-recovery-length__controls {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.workout-recovery-length__step {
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

.workout-recovery-length__step:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.workout-recovery-length__step:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.workout-recovery-length__value {
  flex: 1 1 0;
  min-width: 0;
  color: var(--color-black-800);
  text-align: center;
  white-space: nowrap;
}
</style>
