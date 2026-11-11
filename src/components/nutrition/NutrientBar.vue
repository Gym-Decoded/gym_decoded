<script setup lang="ts">
import { computed } from 'vue'
import { progressPercent, type Macro } from './types'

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
</script>

<template>
  <div
    class="nutrient-bar"
    :class="`nutrient-bar--${macro}`"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="goal"
    :aria-valuenow="Math.min(current, goal)"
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

.nutrient-bar--protein .nutrient-bar__fill {
  background: var(--color-nutrient-proteins);
}

.nutrient-bar--fat .nutrient-bar__fill {
  background: var(--color-nutrient-fats);
}

.nutrient-bar--carb .nutrient-bar__fill {
  background: var(--color-nutrient-carbs);
}
</style>
