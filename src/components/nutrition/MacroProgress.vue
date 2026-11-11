<script setup lang="ts">
import { computed } from 'vue'
import NutrientBar from './NutrientBar.vue'
import { MACRO_LABELS, type Macro } from './types'

const props = withDefaults(
  defineProps<{
    macro?: Macro
    current?: number
    goal?: number
    /** Overrides the default Czech macro name. */
    label?: string
    unit?: string
  }>(),
  { macro: 'protein', current: 51, goal: 159, label: undefined, unit: 'g' },
)

const title = computed(() => props.label ?? MACRO_LABELS[props.macro])
</script>

<template>
  <div class="macro-progress" :class="`macro-progress--${macro}`">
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

.macro-progress__value {
  color: var(--color-black-900);
}
</style>
