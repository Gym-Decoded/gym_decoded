<script setup lang="ts">
import { computed } from 'vue'
import { isOverGoalThreshold, progressPercent, type Macro } from './types'

const props = withDefaults(
  defineProps<{
    macro: Macro
    current: number
    goal: number
    /** Accessible name of the progress bar. */
    label?: string
  }>(),
  { label: undefined },
)

const percent = computed(() => progressPercent(props.current, props.goal))
const overGoal = computed(() => isOverGoalThreshold(props.current, props.goal))
</script>

<template>
  <div
    class="nutrient-bar"
    :class="[`nutrient-bar--${macro}`, { 'nutrient-bar--over-goal': overGoal }]"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="goal"
    :aria-valuenow="Math.min(current, goal)"
    :aria-valuetext="overGoal ? `${current} z ${goal}, cíl překročen nejméně o 20 %` : undefined"
  >
    <div class="nutrient-bar__fill" :style="{ width: `${percent}%` }" />
  </div>
</template>

<style scoped>
.nutrient-bar {
  display: flex;
  width: 100%;
  height: 4px;
  border-radius: var(--space-xs);
  background: var(--color-neutral-bar);
  overflow: hidden;
}

.nutrient-bar__fill {
  height: 100%;
  border-radius: var(--space-xs);
}

@media (prefers-reduced-motion: no-preference) {
  .nutrient-bar__fill {
    transition: width 280ms cubic-bezier(.2, .75, .25, 1), background-color 160ms ease-out;
  }
}

.nutrient-bar--protein .nutrient-bar__fill {
  background: var(--color-nutrient-proteins);
}

.nutrient-bar--fat .nutrient-bar__fill {
  background: var(--color-nutrient-fats);
}

.nutrient-bar--carb .nutrient-bar__fill {
  background: var(--color-nutrient-carbs);
}

.nutrient-bar--over-goal .nutrient-bar__fill {
  background: var(--color-state-danger-strong);
}
</style>
