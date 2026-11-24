<script setup lang="ts">
import { computed } from 'vue'
import NutrientBar from './NutrientBar.vue'
import { isOverGoalThreshold, MACRO_LABELS, type Macro } from './types'

const props = withDefaults(
  defineProps<{
    macro?: Macro
    current?: number
    goal?: number
    /** Overrides the default Czech macro name. */
    label?: string
    unit?: string
    /** Stretches the component and its bar to the full width of the parent instead of a fixed 100 px bar. */
    fill?: boolean
  }>(),
  { macro: 'protein', current: 51, goal: 159, label: undefined, unit: 'g', fill: false },
)

const title = computed(() => props.label ?? MACRO_LABELS[props.macro])
const overGoal = computed(() => isOverGoalThreshold(props.current, props.goal))
</script>

<template>
  <div class="macro-progress" :class="[`macro-progress--${macro}`, { 'macro-progress--fill': fill, 'macro-progress--over-goal': overGoal }]">
    <p class="macro-progress__label text-body-sm">{{ title }}</p>
    <NutrientBar class="macro-progress__bar" :macro="macro" :current="current" :goal="goal" :label="title" />
    <p class="macro-progress__value text-body-sm-semibold">{{ current }} / {{ goal }}{{ unit }}</p>
  </div>
</template>

<style scoped>
.macro-progress {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-sm);
  white-space: nowrap;
}

.macro-progress__label {
  color: var(--color-neutral-muted);
}

.macro-progress__bar {
  width: 100px;
}

.macro-progress--fill {
  display: flex;
  width: 100%;
}

.macro-progress--fill .macro-progress__bar {
  width: 100%;
}

.macro-progress__value {
  color: var(--color-black-900);
}

.macro-progress--over-goal :is(.macro-progress__label, .macro-progress__value) {
  color: var(--color-state-danger-strong);
}
</style>
