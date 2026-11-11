<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useCountdown } from './useCountdown'

const props = withDefaults(
  defineProps<{
    /** Counts `seconds` down by one every `intervalMs` while true; pausing keeps the value. */
    running?: boolean
    intervalMs?: number
    message?: string
  }>(),
  {
    running: false,
    intervalMs: 1000,
    message: 'Odpočívej. Pokračuj po skončení pauzy.',
  },
)

/** Remaining seconds (any positive number). */
const seconds = defineModel<number>('seconds', { default: 90 })
/** Prototype tick phase – alternates A/B on every elapsed second. */
const tick = defineModel<'A' | 'B'>('tick', { default: 'A' })

const emit = defineEmits<{ finished: [] }>()

useCountdown({
  remaining: seconds,
  running: toRef(props, 'running'),
  intervalMs: toRef(props, 'intervalMs'),
  onStep: (steps) => {
    if (steps % 2 === 1) tick.value = tick.value === 'A' ? 'B' : 'A'
  },
  onFinish: () => emit('finished'),
})

const label = computed(() => `${Math.max(0, Math.round(seconds.value))} s`)
</script>

<template>
  <div class="workout-live-rest-timer" :data-tick="tick">
    <p class="workout-live-rest-timer__time text-heading-lg-m" role="timer">{{ label }}</p>
    <p class="workout-live-rest-timer__message text-body-xs">{{ message }}</p>
  </div>
</template>

<style scoped>
.workout-live-rest-timer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-lg);
  width: 100%;
}

.workout-live-rest-timer__time {
  color: var(--color-primary-800);
  white-space: nowrap;
}

.workout-live-rest-timer__message {
  color: var(--color-neutral-muted);
  text-align: center;
}
</style>
