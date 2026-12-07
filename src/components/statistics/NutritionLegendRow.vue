<script setup lang="ts">
import { computed } from 'vue'
import { MACRO_COLORS, MACRO_LABELS, MEAL_COLORS, MEAL_LABELS, type Macro, type MealType } from '../../lib/nutrition'

const props = defineProps<{
  /** Meal or macronutrient – selects the dot colour and the default label. */
  type: MealType | Macro
  label?: string
  value: string
}>()

const isMacro = (type: MealType | Macro): type is Macro => type in MACRO_LABELS
const labelText = computed(() => props.label ?? (isMacro(props.type) ? MACRO_LABELS[props.type] : MEAL_LABELS[props.type]))
const color = computed(() => (isMacro(props.type) ? MACRO_COLORS[props.type] : MEAL_COLORS[props.type]))
</script>

<template>
  <div class="nutrition-legend-row" :style="{ '--legend-color': color }">
    <span class="nutrition-legend-row__dot" aria-hidden="true" />
    <span class="nutrition-legend-row__label text-body-xs">{{ labelText }}</span>
    <span class="nutrition-legend-row__value text-body-xs-semibold">{{ value }}</span>
  </div>
</template>

<style scoped>
.nutrition-legend-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  height: 22px;
  overflow: hidden;
}

.nutrition-legend-row__dot {
  flex-shrink: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--legend-color);
}

.nutrition-legend-row__label {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-black-800);
}

.nutrition-legend-row__value {
  flex-shrink: 0;
  color: var(--color-primary-900);
  white-space: nowrap;
}
</style>
