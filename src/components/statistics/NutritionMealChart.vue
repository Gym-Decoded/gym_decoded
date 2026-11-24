<script setup lang="ts">
import { computed, useId } from 'vue'
import { formatDate } from '../../lib/dates'
import { kcal, num } from '../../lib/format'
import NutritionLegendRow from './NutritionLegendRow.vue'
import type { NutritionStatsDay } from './statistics'

const props = defineProps<{ day: NutritionStatsDay }>()
const titleId = useId()

const meals = computed(() => [
  { type: 'breakfast', energy: Number(props.day.breakfast_kcal), color: 'var(--color-primary-900)' },
  { type: 'lunch', energy: Number(props.day.lunch_kcal), color: 'var(--color-primary-main)' },
  { type: 'dinner', energy: Number(props.day.dinner_kcal), color: 'var(--color-primary-400)' },
  { type: 'snack', energy: Number(props.day.snack_kcal), color: 'var(--color-primary-100)' },
] as const)

const total = computed(() => meals.value.reduce((sum, meal) => sum + meal.energy, 0))
const slices = computed(() => {
  let start = 0
  return meals.value.filter((meal) => meal.type !== 'snack' || meal.energy > 0).map((meal) => {
    const share = total.value > 0 ? (meal.energy / total.value) * 100 : 0
    const end = start + share
    const angle = (start + share / 2) * 2 * Math.PI / 100
    const radius = share >= 100 ? 0 : 32
    const slice = {
      ...meal,
      share,
      stop: `${meal.color} ${start}% ${end}%`,
      left: `${50 + Math.sin(angle) * radius}%`,
      top: `${50 - Math.cos(angle) * radius}%`,
    }
    start = end
    return slice
  })
})

const pie = computed(() => `conic-gradient(${slices.value.map((slice) => slice.stop).join(', ')})`)
</script>

<template>
  <section class="nutrition-meal-chart stack-sm" :aria-labelledby="titleId">
    <header class="nutrition-meal-chart__header">
      <h3 :id="titleId" class="text-body-sm-semibold">Kalorie podle jídel</h3>
      <time :datetime="day.day" class="nutrition-meal-chart__date text-body-xs">{{ formatDate(day.day) }}</time>
    </header>
    <template v-if="total > 0">
      <div class="nutrition-meal-chart__figure" aria-hidden="true">
        <div class="nutrition-meal-chart__pie" :style="{ background: pie }">
          <template v-for="slice in slices" :key="slice.type">
            <span
              v-if="slice.share >= 10"
              class="nutrition-meal-chart__share text-body-xs-semibold"
              :class="{ 'nutrition-meal-chart__share--snack': slice.type === 'snack' }"
              :style="{ left: slice.left, top: slice.top }"
            >{{ num(slice.share) }} %</span>
          </template>
        </div>
      </div>
      <NutritionLegendRow v-for="slice in slices" :key="slice.type" :type="slice.type" :value="`${kcal(slice.energy)} · ${num(slice.share)} %`" />
    </template>
    <p v-else class="text-body-sm muted">V tento den nejsou zapsané žádné kalorie.</p>
  </section>
</template>

<style scoped>
.nutrition-meal-chart {
  align-self: start;
  min-width: 0;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.nutrition-meal-chart__header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-md);
  min-height: 20px;
}

.nutrition-meal-chart__date {
  flex-shrink: 0;
  color: var(--color-neutral-muted);
}

.nutrition-meal-chart__figure {
  display: grid;
  place-items: center;
  height: 188px;
}

.nutrition-meal-chart__pie {
  position: relative;
  width: 176px;
  height: 176px;
  border-radius: 50%;
}

.nutrition-meal-chart__share {
  position: absolute;
  color: var(--color-white);
  white-space: nowrap;
  transform: translate(-50%, -50%);
}

.nutrition-meal-chart__share--snack {
  color: var(--color-primary-900);
}
</style>
