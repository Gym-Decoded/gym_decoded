<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useCountdown } from './useCountdown'

const props = withDefaults(
  defineProps<{
    /** Rest length the progress bar is relative to. */
    totalSeconds?: number
    /** Counts `seconds` down by one every `intervalMs` while true. */
    running?: boolean
    intervalMs?: number
    restMessage?: string
    doneMessage?: string
  }>(),
  {
    totalSeconds: 120,
    running: false,
    intervalMs: 1000,
    restMessage: 'Odpočívej. Další cvik je připravený.',
    doneMessage: 'Pauza skončila. Můžeš pokračovat.',
  },
)

/** Remaining seconds of the rest. */
const seconds = defineModel<number>('seconds', { default: 120 })

const emit = defineEmits<{ finished: [] }>()

useCountdown({
  remaining: seconds,
  running: toRef(props, 'running'),
  intervalMs: toRef(props, 'intervalMs'),
  onFinish: () => emit('finished'),
})

const remaining = computed(() => Math.max(0, Math.round(seconds.value)))
const isDone = computed(() => remaining.value === 0)
const label = computed(() => {
  const minutes = Math.floor(remaining.value / 60)
  const rest = remaining.value % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
})
const progress = computed(() =>
  props.totalSeconds > 0 ? Math.min(1, remaining.value / props.totalSeconds) : 0,
)
</script>

<template>
  <div class="workout-rest-timer" :class="{ 'workout-rest-timer--done': isDone }">
    <p class="workout-rest-timer__time text-heading-lg-m" role="timer">{{ label }}</p>
    <p class="workout-rest-timer__message text-body-xs" aria-live="polite">
      {{ isDone ? doneMessage : restMessage }}
    </p>
    <div
      class="workout-rest-timer__track"
      role="progressbar"
      aria-label="Zbývající pauza"
      aria-valuemin="0"
      :aria-valuemax="totalSeconds"
      :aria-valuenow="remaining"
      :aria-valuetext="label"
    >
      <div class="workout-rest-timer__fill" :style="{ width: `${progress * 100}%` }" />
    </div>
  </div>
</template>

<style scoped>
.workout-rest-timer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-lg);
  width: 100%;
}

.workout-rest-timer__time {
  color: var(--color-primary-800);
  white-space: nowrap;
}

.workout-rest-timer--done .workout-rest-timer__time {
  color: var(--color-state-success);
}

.workout-rest-timer__message {
  color: var(--color-neutral-muted);
  text-align: center;
}

.workout-rest-timer__track {
  align-self: stretch;
  height: 6px;
  margin-inline: var(--space-lg);
  border-radius: 3px;
  background: var(--color-neutral-bar);
  overflow: hidden;
}

.workout-rest-timer__fill {
  height: 100%;
  border-radius: 3px;
  background: var(--color-primary-main);
  transition: width 0.3s linear;
}
</style>
