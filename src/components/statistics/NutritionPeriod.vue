<script setup lang="ts">
import StatisticsDropdown from './StatisticsDropdown.vue'
import { handleTablistKeydown } from './tablistKeyboard'

type NutritionPeriodValue = 'day' | 'week'

const PERIODS: { value: NutritionPeriodValue; label: string }[] = [
  { value: 'day', label: 'Den' },
  { value: 'week', label: 'Týden' },
]
const VALUES = PERIODS.map((period) => period.value)

withDefaults(defineProps<{ label?: string; presentation?: 'dropdown' | 'tabs' }>(), {
  label: 'Období',
  presentation: 'dropdown',
})

const active = defineModel<NutritionPeriodValue>({ default: 'day' })

function onKeydown(event: KeyboardEvent) {
  handleTablistKeydown(event, VALUES, active.value, (value) => (active.value = value))
}
</script>

<template>
  <StatisticsDropdown v-if="presentation === 'dropdown'" v-model="active" :label="label" :options="PERIODS" />
  <div v-else class="nutrition-period" role="tablist" :aria-label="label" @keydown="onKeydown">
    <button
      v-for="period in PERIODS"
      :key="period.value"
      type="button"
      role="tab"
      class="nutrition-period__option text-body-sm-semibold"
      :class="{ 'nutrition-period__option--active': period.value === active }"
      :aria-selected="period.value === active"
      :tabindex="period.value === active ? 0 : -1"
      @click="active = period.value"
    >
      {{ period.label }}
    </button>
  </div>
</template>

<style scoped>
.nutrition-period {
  display: flex;
  gap: var(--space-md);
  width: 100%;
  height: 40px;
}

.nutrition-period__option {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  justify-content: center;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: var(--color-neutral-100);
  color: var(--color-neutral-muted);
  white-space: nowrap;
  cursor: pointer;
}

.nutrition-period__option--active {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.nutrition-period__option:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
