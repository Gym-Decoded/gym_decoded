<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import { formatDecimal } from './logging'

const props = withDefaults(
  defineProps<{
    dateLabel?: string
    /** Increment used by the − / ＋ buttons, in kg. */
    step?: number
    min?: number
    max?: number
  }>(),
  {
    dateLabel: 'Dnes, 7. 11.',
    step: 0.1,
    min: 0,
    max: 500,
  },
)

const emit = defineEmits<{
  save: [weight: number]
  done: []
}>()

/** Weight in kg. */
const weight = defineModel<number>({ default: 72.3 })
const saved = defineModel<boolean>('saved', { default: false })

// Rounding to one decimal avoids floating point drift (72.3 + 0.1 = 72.39999…).
const round = (value: number) => Math.round(value * 10) / 10

const formattedWeight = computed(() => formatDecimal(weight.value))
const formattedStep = computed(() => formatDecimal(props.step))
const canDecrease = computed(() => round(weight.value - props.step) >= props.min)
const canIncrease = computed(() => round(weight.value + props.step) <= props.max)

function adjust(direction: 1 | -1) {
  weight.value = round(weight.value + direction * props.step)
}

function save() {
  saved.value = true
  emit('save', weight.value)
}
</script>

<template>
  <section class="weight-log" :aria-label="saved ? 'Váha je zapsaná' : 'Zapsat váhu'">
    <p class="weight-log__title text-body-lg-semibold">{{ saved ? 'Váha je zapsaná' : 'Zapsat váhu' }}</p>
    <p class="weight-log__date text-body-sm">{{ dateLabel }}</p>
    <div class="weight-log__value" aria-live="polite">
      <span class="weight-log__number text-heading-md-d" data-testid="weight-value">{{ formattedWeight }}</span>
      <span class="weight-log__unit text-body-lg">kg</span>
    </div>

    <template v-if="!saved">
      <div class="weight-log__adjust">
        <button
          type="button"
          class="weight-log__button weight-log__button--step text-body-sm-semibold"
          :aria-label="`Snížit o ${formattedStep} kg`"
          :disabled="!canDecrease"
          @click="adjust(-1)"
        >
          −
        </button>
        <span class="weight-log__step text-body-xs">Krok {{ formattedStep }} kg</span>
        <button
          type="button"
          class="weight-log__button weight-log__button--step weight-log__button--plus text-body-sm-semibold"
          :aria-label="`Zvýšit o ${formattedStep} kg`"
          :disabled="!canIncrease"
          @click="adjust(1)"
        >
          ＋
        </button>
      </div>
      <button type="button" class="weight-log__button text-body-sm-semibold" @click="save">Uložit váhu</button>
    </template>

    <template v-else>
      <p class="weight-log__message text-body-sm">{{ formattedWeight }} kg bylo přidáno do deníku.</p>
      <div class="weight-log__confirmation">
        <AppIcon name="check" label="Uloženo" />
      </div>
      <button type="button" class="weight-log__button text-body-sm-semibold" @click="emit('done')">Hotovo</button>
    </template>
  </section>
</template>

<style scoped>
.weight-log {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 24px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.weight-log__title,
.weight-log__message {
  color: var(--color-black-800);
}

.weight-log__date,
.weight-log__unit,
.weight-log__step {
  color: var(--color-neutral-muted);
}

.weight-log__value {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-md);
  width: 100%;
  white-space: nowrap;
}

.weight-log__number {
  color: var(--color-black-800);
}

.weight-log__adjust {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  width: 100%;
}

.weight-log__button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 14px 0;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-primary-main);
  color: var(--color-white);
  white-space: nowrap;
  cursor: pointer;
}

.weight-log__button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

/* Limits keep the Figma look; only the pointer changes. */
.weight-log__button:disabled {
  cursor: default;
}

.weight-log__button--step {
  flex-shrink: 0;
  width: 48px;
  border-radius: var(--radius-lg);
}

.weight-log__button--plus {
  font-weight: 700;
}

.weight-log__confirmation {
  display: flex;
  justify-content: center;
  width: 100%;
  color: var(--color-state-success);
}
</style>
