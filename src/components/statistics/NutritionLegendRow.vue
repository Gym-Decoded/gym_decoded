<script setup lang="ts">
import { computed } from 'vue'

type LegendType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'protein' | 'carbs' | 'fats'

const LABELS: Record<LegendType, string> = {
  breakfast: 'Snídaně',
  lunch: 'Oběd',
  dinner: 'Večeře',
  snack: 'Svačiny',
  protein: 'Protein',
  carbs: 'Sacharidy',
  fats: 'Tuky',
}

const props = withDefaults(
  defineProps<{
    /** Meal or nutrient – selects the dot colour (and the default label). */
    type?: LegendType
    label?: string
    value?: string
  }>(),
  {
    type: 'breakfast',
    label: undefined,
    value: '600 kcal · 33,3 %',
  },
)

const labelText = computed(() => props.label ?? LABELS[props.type])
</script>

<template>
  <div class="nutrition-legend-row" :class="`nutrition-legend-row--${type}`">
    <span class="nutrition-legend-row__dot" aria-hidden="true" />
    <span class="nutrition-legend-row__label text-body-xs">{{ labelText }}</span>
    <span class="nutrition-legend-row__value text-body-xs-semibold">{{ value }}</span>
  </div>
</template>

<style scoped>
.nutrition-legend-row {
  --legend-color: var(--color-primary-900);

  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  height: 22px;
  overflow: hidden;
}

.nutrition-legend-row--lunch {
  --legend-color: var(--color-primary-main);
}

.nutrition-legend-row--dinner {
  --legend-color: var(--color-primary-400);
}

.nutrition-legend-row--snack {
  --legend-color: var(--color-primary-100);
}

.nutrition-legend-row--protein {
  --legend-color: var(--color-nutrient-proteins);
}

.nutrition-legend-row--carbs {
  --legend-color: var(--color-nutrient-carbs);
}

.nutrition-legend-row--fats {
  --legend-color: var(--color-nutrient-fats);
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
