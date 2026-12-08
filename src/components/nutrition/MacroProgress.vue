<script setup lang="ts">
import { computed } from 'vue'
import NutrientBar from './NutrientBar.vue'
import { isOverGoalThreshold } from './types'
import { MACRO_LABELS, type Macro } from '../../lib/nutrition'

const props = withDefaults(
  defineProps<{
    macro: Macro
    current: number
    goal: number
    /** Overrides the default Czech macro name. */
    label?: string
    unit?: string
    /** Stretches the component and its bar to the full width of the parent instead of a fixed 100 px bar. */
    fill?: boolean
  }>(),
  { label: undefined, unit: 'g', fill: false },
)

const title = computed(() => props.label ?? MACRO_LABELS[props.macro])
const overGoal = computed(() => isOverGoalThreshold(props.current, props.goal))
</script>

<template>
  <div class="macro-progress" :class="[`macro-progress--${macro}`, { 'macro-progress--fill': fill, 'macro-progress--over-goal': overGoal }]">
    <p class="macro-progress__label text-body-sm">{{ title }}</p>
    <p class="macro-progress__value text-body-sm-semibold">{{ current }} / {{ goal }}{{ unit }}</p>
    <NutrientBar class="macro-progress__bar" :macro="macro" :current="current" :goal="goal" :label="title" />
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
  color: var(--color-neutral-strong);
}

.macro-progress__bar {
  width: 100px;
  margin-top: 2px;
}

/* Full-width variant follows the MFP "Today" macro row: left-aligned label, value, then the bar. */
.macro-progress--fill {
  display: flex;
  align-items: flex-start;
  width: 100%;
}

.macro-progress--fill .macro-progress__bar {
  width: 100%;
}

.macro-progress__value {
  color: var(--color-black-900);
  font-weight: var(--font-weight-bold);
}

.macro-progress--over-goal :is(.macro-progress__label, .macro-progress__value) {
  color: var(--color-state-danger-strong);
}
</style>
