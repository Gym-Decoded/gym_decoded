<script setup lang="ts">
import { computed, useId } from 'vue'
import { formatDate, formatDayMonth } from '../../lib/dates'
import { num, plural } from '../../lib/format'
import { averageOfLogged } from '../../lib/stats'
import { MACRO_COLORS, macroCalories } from '../../lib/nutrition'
import NutritionChartSelector from './NutritionChartSelector.vue'
import type { NutritionStatsDay } from './statistics'

const props = defineProps<{
  days: NutritionStatsDay[]
  embedded?: boolean
  selectedDay: string | null
}>()
const emit = defineEmits<{ 'update:selectedDay': [day: string | null] }>()
const metric = defineModel<string>({ default: 'Energie z makroživin' })
const titleId = useId()

type Metric = {
  value: 'energy_kcal' | 'protein_g' | 'carbs_g' | 'fat_g'
  target: 'target_kcal' | 'target_protein_g' | 'target_carbs_g' | 'target_fat_g'
  unit: 'kcal' | 'g'
  color: string
}

const METRICS: Record<string, Metric | undefined> = {
  Kalorie: { value: 'energy_kcal', target: 'target_kcal', unit: 'kcal', color: 'var(--color-nutrient-kcal)' },
  Protein: { value: 'protein_g', target: 'target_protein_g', unit: 'g', color: MACRO_COLORS.protein },
  Sacharidy: { value: 'carbs_g', target: 'target_carbs_g', unit: 'g', color: MACRO_COLORS.carbs },
  Tuky: { value: 'fat_g', target: 'target_fat_g', unit: 'g', color: MACRO_COLORS.fat },
}

const definition = computed(() => METRICS[metric.value])
const unit = computed(() => definition.value?.unit ?? 'kcal')
const series = computed(() => {
  const def = definition.value
  return props.days.map((row) => {
    const { protein, fat, carbs } = macroCalories(row)
    const segments = def ? [{ value: Number(row[def.value]), color: def.color }] : [
      { value: protein, color: MACRO_COLORS.protein },
      { value: fat, color: MACRO_COLORS.fat },
      { value: carbs, color: MACRO_COLORS.carbs },
    ]
    return {
      day: row.day,
      segments,
      value: row.entries > 0 ? segments.reduce((sum, part) => sum + part.value, 0) : null,
      target: def ? row[def.target] : null,
      protein,
      fat,
      carbs,
    }
  })
})

const maximum = computed(() => {
  const largest = Math.max(3, ...series.value.map((row) => row.value ?? 0))
  const magnitude = 10 ** Math.floor(Math.log10(largest))
  return Math.ceil(largest / magnitude) * magnitude
})
const ticks = [1, 2 / 3, 1 / 3, 0]
const selected = computed(() => series.value.find((row) => row.day === props.selectedDay))
const average = computed(() => averageOfLogged(series.value))
const loggedDays = computed(() => series.value.filter((row) => row.value != null).length)

function amount(value: number | null): string {
  return value === null ? 'bez zápisu' : `${num(value, unit.value === 'kcal' ? 0 : 1)} ${unit.value}`
}
</script>

<template>
  <section class="nutrition-week stack-sm" :class="{ 'nutrition-week--embedded': embedded }" :aria-labelledby="embedded ? undefined : titleId">
    <h2 v-if="!embedded" :id="titleId" class="text-body-md-semibold">Týdenní přehled</h2>
    <div class="nutrition-week-chart stack-sm">
      <NutritionChartSelector v-model="metric" />
      <p class="nutrition-week-chart__unit text-body-xs">{{ unit }} za den</p>
      <div class="nutrition-week-chart__plot" role="group" aria-label="Hodnoty po dnech">
        <div class="nutrition-week-chart__axis" aria-hidden="true">
          <div v-for="tick in ticks" :key="tick" class="nutrition-week-chart__grid-line" :style="{ top: `${(1 - tick) * 100}%` }">
            <span class="nutrition-week-chart__tick text-body-xs">{{ num(tick * maximum, 0) }}</span>
          </div>
        </div>
        <div class="nutrition-week-chart__columns">
          <button
            v-for="row in series"
            :key="row.day"
            type="button"
            class="nutrition-week-chart__column"
            :aria-label="`${formatDate(row.day)} · ${amount(row.value)}`"
            :aria-pressed="selectedDay === row.day"
            @click="emit('update:selectedDay', selectedDay === row.day ? null : row.day)"
          >
            <span v-if="row.value !== null" :key="metric" class="nutrition-week-chart__stack" aria-hidden="true">
              <span
                v-for="segment in row.segments"
                :key="segment.color"
                class="nutrition-week-chart__bar"
                :style="{ height: `${(segment.value / maximum) * 100}%`, backgroundColor: segment.color }"
              />
            </span>
            <span class="nutrition-week-chart__date text-body-xs" aria-hidden="true">{{ formatDayMonth(row.day) }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="muted text-body-xs" aria-live="polite">
      <template v-if="selected">
        <p><strong>{{ formatDate(selected.day) }}</strong> · {{ amount(selected.value) }}<template v-if="selected.target != null"> · Cíl {{ amount(selected.target) }}</template></p>
        <p v-if="!definition && selected.value !== null">Bílkoviny {{ amount(selected.protein) }} · Tuky {{ amount(selected.fat) }} · Sacharidy {{ amount(selected.carbs) }}</p>
      </template>
      <p v-else-if="average !== null"><strong>Denní průměr {{ amount(average) }}</strong> · Z {{ loggedDays }} {{ plural(loggedDays, 'dne', 'dnů', 'dnů') }} se zápisem</p>
      <p v-else>V tomto týdnu zatím není žádný zápis.</p>
    </div>
  </section>
</template>

<style scoped>
.nutrition-week-chart {
  min-width: 0;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  container-type: inline-size;
}

.nutrition-week--embedded {
  gap: var(--space-lg);
}

.nutrition-week--embedded .nutrition-week-chart {
  padding: var(--space-md) var(--space-md) 0;
  background: var(--color-neutral-100);
}

.nutrition-week--embedded .nutrition-week-chart__unit,
.nutrition-week--embedded .nutrition-week-chart__plot {
  color: var(--color-neutral-strong);
}

.nutrition-week-chart__unit,
.nutrition-week-chart__plot {
  color: var(--color-neutral-muted);
}

.nutrition-week-chart__plot {
  --nutrition-axis-width: clamp(36px, 14.5cqi, 47px);

  position: relative;
  height: 216px;
}

.nutrition-week-chart__axis,
.nutrition-week-chart__columns {
  position: absolute;
  inset: 12px 0 36px var(--nutrition-axis-width);
}

.nutrition-week-chart__grid-line {
  position: absolute;
  width: 100%;
  height: 1px;
  background: var(--color-neutral-200);
}

.nutrition-week-chart__tick {
  position: absolute;
  right: 100%;
  width: var(--nutrition-axis-width);
  transform: translateY(-50%);
  white-space: nowrap;
}

.nutrition-week-chart__columns {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  padding-right: var(--space-md);
}

.nutrition-week-chart__column {
  position: relative;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
  background: transparent;
  cursor: pointer;
}

.nutrition-week-chart__column[aria-pressed='true'] {
  background: var(--color-neutral-200);
}

@media (hover: hover) {
  .nutrition-week-chart__column:hover {
    background: var(--color-neutral-200);
  }
}

.nutrition-week-chart__column:focus-visible {
  outline: 2px solid var(--color-primary-main);
  outline-offset: -2px;
}

.nutrition-week-chart__stack {
  position: absolute;
  inset-block: 0;
  left: 50%;
  display: flex;
  flex-direction: column-reverse;
  width: min(56%, 34px);
  transform: translateX(-50%);
}

.nutrition-week-chart__bar {
  flex: none;
}

.nutrition-week-chart__date {
  position: absolute;
  top: calc(100% + 13px);
  left: 50%;
  font-size: clamp(10px, 4cqi, 12px);
  white-space: nowrap;
  transform: translateX(-50%);
}

@media (prefers-reduced-motion: no-preference) {
  .nutrition-week-chart__column {
    transition: background-color 160ms ease-out;
  }

  .nutrition-week-chart__stack {
    transform-origin: bottom;
    animation: nutrition-bars-appear 280ms cubic-bezier(0.2, 0.75, 0.3, 1);
  }

  .nutrition-week-chart__bar {
    transition: height 220ms ease-out;
  }

  @keyframes nutrition-bars-appear {
    from {
      scale: 1 0.15;
      opacity: 0.4;
    }
  }
}
</style>
