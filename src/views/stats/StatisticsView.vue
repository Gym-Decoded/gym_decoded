<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../../components/base/AppIcon.vue'
import StatisticsTabs from '../../components/statistics/StatisticsTabs.vue'
import StatisticsWeightChart from '../../components/statistics/StatisticsWeightChart.vue'
import StatisticsHistoryRow from '../../components/statistics/StatisticsHistoryRow.vue'
import StatisticsPagination from '../../components/statistics/StatisticsPagination.vue'
import StatisticsExerciseTable from '../../components/statistics/StatisticsExerciseTable.vue'
import NutritionLegendRow from '../../components/statistics/NutritionLegendRow.vue'
import NutritionMealChart from '../../components/statistics/NutritionMealChart.vue'
import NutritionWeekChart from '../../components/statistics/NutritionWeekChart.vue'
import type { ExerciseStatistics } from '../../components/statistics/statistics'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { addDays, formatDate, isIsoDate } from '../../lib/dates'
import { kcal, kg, num } from '../../lib/format'
import { movingAverage } from '../../lib/stats'
import { macroCalories } from '../../lib/nutrition'
import { WEIGHT_PAGE, getNutritionStats, getWeightSeries, listWeights } from '../../lib/api/diary'
import { getLastPerformance, setFavorite } from '../../lib/api/workouts'

type Tab = 'weight' | 'nutrition' | 'exercises'

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const tab = computed<Tab>({
  get: () => (['weight', 'nutrition', 'exercises'] as const).find((t) => t === route.query.tab) ?? 'weight',
  set: (value) => void router.replace({ query: { ...route.query, tab: value } }),
})

// Weight (#23) ------------------------------------------------------------------
const PERIODS = [
  { value: 30, label: '30 dní' },
  { value: 90, label: '90 dní' },
  { value: 365, label: 'Rok' },
  { value: 0, label: 'Vše' },
]
const period = ref(90)
const weightFrom = computed(() => (period.value ? addDays(today(), -(period.value - 1)) : null))
const series = useLoader(() => getWeightSeries(weightFrom.value, today()))
const historyPage = ref(1)
const history = useLoader(() => listWeights(historyPage.value, weightFrom.value))

watch(
  [tab, period],
  () => {
    if (tab.value !== 'weight') return
    historyPage.value = 1
    void series.reload()
    void history.reload()
  },
  { immediate: true },
)

const points = computed(() => (series.data.value ?? []).map((p) => ({ date: p.day, value: Number(p.weight_kg) })))
const latestWeight = computed(() => points.value.at(-1))
const trend = computed(() => movingAverage(points.value))
const weightChange = computed(() => {
  const first = points.value[0]
  const last = latestWeight.value
  return points.value.length > 1 && first && last ? last.value - first.value : null
})
const weightChangeLabel = computed(() => {
  const change = weightChange.value
  return change !== null && change >= 0.05 ? `+${kg(change)}` : kg(change)
})
const historyPages = computed(() => Math.max(1, Math.ceil((history.data.value?.total ?? 0) / WEIGHT_PAGE)))
const noWeightRecords = computed(() =>
  !series.loading.value && !series.error.value && !latestWeight.value &&
  !history.loading.value && !history.error.value && history.data.value?.total === 0,
)

async function changeHistoryPage(p: number) {
  historyPage.value = p
  await history.reload()
}

// Nutrition (#24) ------------------------------------------------------------------
const nutritionDay = ref(isIsoDate(route.query.den) ? route.query.den : today())
const selectedNutritionDay = ref<string | null>(null)
const dailyDate = computed(() => selectedNutritionDay.value ?? nutritionDay.value)
const metric = ref('Energie z makroživin')
const nutrition = useLoader(() => getNutritionStats(addDays(nutritionDay.value, -6), nutritionDay.value))
watch([tab, nutritionDay], () => tab.value === 'nutrition' && void nutrition.reload(), { immediate: true })

function selectNutritionDay(event: Event) {
  const input = event.target as HTMLInputElement
  if (!isIsoDate(input.value) || input.value > today()) {
    input.value = nutritionDay.value
    return
  }
  selectedNutritionDay.value = null
  nutritionDay.value = input.value
}

const dayRow = computed(() => nutrition.data.value?.find((row) => row.day === dailyDate.value) ?? null)
const macroEnergy = computed(() => {
  const r = dayRow.value
  if (!r) return null
  const { protein, fat, carbs } = macroCalories(r)
  const total = protein + fat + carbs
  return total > 0 ? { protein: protein / total * 100, carbs: carbs / total * 100, fat: fat / total * 100 } : null
})

// Exercises (#25) --------------------------------------------------------------------
const performance = useLoader(() => getLastPerformance(null))
const favoriteError = ref<string | null>(null)
const pendingFavorites = reactive(new Map<number, boolean>())
watch(tab, () => {
  if (tab.value === 'exercises' && !pendingFavorites.size) void performance.reload()
}, { immediate: true })

async function saveFavorite(id: number, favorite: boolean) {
  pendingFavorites.set(id, favorite)
  favoriteError.value = null
  try {
    await setFavorite(id, favorite)
    performance.data.value = performance.data.value?.map((row) =>
      row.exercise_id === id ? { ...row, is_favorite: favorite } : row,
    ) ?? null
  } catch (e) {
    favoriteError.value = errorMessage(e)
  } finally {
    pendingFavorites.delete(id)
  }
}

const exerciseRows = computed<ExerciseStatistics[]>({
  get: () =>
    (performance.data.value ?? []).map((p) => ({
      id: String(p.exercise_id),
      name: p.name,
      lastLoadKg: p.load_kg,
      lastReps: p.reps,
      favorite: pendingFavorites.get(p.exercise_id) ?? p.is_favorite,
      favoritePending: pendingFavorites.has(p.exercise_id),
    })),
  set: (rows) => {
    for (const row of rows) {
      const id = Number(row.id)
      const before = performance.data.value?.find((p) => p.exercise_id === id)
      const favorite = Boolean(row.favorite)
      if (before && before.is_favorite !== favorite && !pendingFavorites.has(id)) {
        void saveFavorite(id, favorite)
      }
    }
  },
})
</script>

<template>
  <div class="stats">
    <PageHeader title="Statistiky" class="stats__header" />
    <StatisticsTabs v-model="tab" class="stats__tabs" presentation="tabs" id-prefix="statistics" />

    <div id="statistics-panel" class="stats__panel" role="tabpanel" :aria-labelledby="`statistics-tab-${tab}`" tabindex="0">
      <template v-if="tab === 'weight'">
        <section class="card stats__card" aria-labelledby="weight-chart-title">
          <div class="stats__section-header">
            <h2 id="weight-chart-title" class="text-heading-xs-m">Tělesná hmotnost</h2>
            <div class="stats__periods" role="group" aria-label="Období">
              <button
                v-for="p in PERIODS"
                :key="p.value"
                type="button"
                class="stats__period text-body-xs-semibold"
                :aria-pressed="period === p.value"
                @click="period = p.value"
              >{{ p.label }}</button>
            </div>
          </div>
          <PageState
            :loading="series.loading.value"
            :error="series.error.value"
            :empty="!latestWeight"
            empty-title="Žádná měření"
            empty-text="V tomto období nemáš žádný záznam hmotnosti."
            @retry="series.reload"
          >
            <template #empty>
              <RouterLink v-if="noWeightRecords" to="/zapis/vaha" class="pill-button text-body-sm-semibold">Zapsat hmotnost</RouterLink>
            </template>
            <dl v-if="latestWeight" class="stats__weight-summary">
              <div class="stats__weight-latest">
                <dt>Poslední měření</dt>
                <dd class="text-heading-md-m">{{ kg(latestWeight.value) }}</dd>
                <dd><time :datetime="latestWeight.date">{{ formatDate(latestWeight.date) }}</time></dd>
              </div>
              <div>
                <dt>Změna za období</dt>
                <dd class="text-body-md-semibold">{{ weightChangeLabel }}</dd>
              </div>
              <div>
                <dt>7denní průměr</dt>
                <dd class="text-body-md-semibold">{{ kg(trend.at(-1)?.value) }}</dd>
              </div>
            </dl>
            <StatisticsWeightChart layout="dashboard" :points="points" />
            <details class="stats__chart-notes text-body-xs">
              <summary>Jak číst graf</summary>
              <p>Graf zobrazuje poslední měření každého dne podle tvého časového pásma. Dny bez měření vynechává. Změnu počítáme od prvního do posledního měření ve vybraném období. 7denní průměr vychází z měření za 7 kalendářních dnů do posledního měření.</p>
            </details>
          </PageState>
        </section>

        <section v-if="!noWeightRecords" class="card stats__card" aria-labelledby="weight-list-title">
          <div class="stats__section-header">
            <h2 id="weight-list-title" class="text-heading-xs-m">Historie měření</h2>
            <RouterLink to="/zapis/vaha" class="stats__history-link text-body-xs-semibold">
              Upravit měření <AppIcon name="angle-right" :width="6" />
            </RouterLink>
          </div>
          <PageState :loading="history.loading.value" :error="history.error.value" :empty="!history.data.value?.rows.length" empty-title="V tomto období nic" @retry="history.reload">
            <ul class="list-reset stats__history">
              <li v-for="w in history.data.value?.rows" :key="w.id">
                <StatisticsHistoryRow :date="w.measured_on" :weight-kg="Number(w.weight_kg)" />
              </li>
            </ul>
            <StatisticsPagination
              v-if="historyPages > 1"
              class="stats__pagination"
              :model-value="historyPage"
              :page-count="historyPages"
              :max-visible="3"
              @update:model-value="changeHistoryPage"
            />
          </PageState>
        </section>
      </template>

      <template v-else-if="tab === 'nutrition'">
        <section class="card stats__card" aria-labelledby="weekly-stats-title">
          <div class="stats__section-header">
            <h2 id="weekly-stats-title" class="text-heading-xs-m">Týdenní přehled</h2>
            <label class="stats__date text-body-xs-semibold">
              <span>Konec období</span>
              <input :value="nutritionDay" type="date" class="select" :max="today()" @change="selectNutritionDay" />
            </label>
          </div>
          <PageState :loading="nutrition.loading.value" :error="nutrition.error.value" @retry="nutrition.reload">
            <NutritionWeekChart
              v-model="metric"
              v-model:selected-day="selectedNutritionDay"
              :days="nutrition.data.value ?? []"
              embedded
            />
          </PageState>
        </section>
        <section v-if="!nutrition.loading.value && !nutrition.error.value" class="stats__daily-section" aria-labelledby="daily-stats-title">
          <div class="stats__section-header">
            <h2 id="daily-stats-title" class="text-heading-xs-m">Denní přehled</h2>
            <time :datetime="dailyDate" class="muted text-body-xs">{{ formatDate(dailyDate) }}</time>
          </div>
          <div v-if="dayRow?.entries" :key="dailyDate" class="stats__daily">
            <NutritionMealChart :day="dayRow" :show-date="false" class="card stats__card stats__meals" />
            <section class="card stats__card stats__daily-totals" aria-labelledby="daily-totals-title">
              <div class="stack-sm">
                <h3 id="daily-totals-title" class="text-body-md-semibold">Denní součet</h3>
                <p class="stats__daily-energy text-heading-sm-m">
                  {{ kcal(dayRow.energy_kcal) }}
                  <span v-if="dayRow.target_kcal" class="muted text-body-sm">z {{ kcal(dayRow.target_kcal) }}</span>
                </p>
                <p v-if="dayRow.target_kcal" class="muted text-body-xs">Zbývá {{ kcal(Math.max(0, dayRow.target_kcal - dayRow.energy_kcal)) }} do cíle.</p>
              </div>
              <div v-if="macroEnergy" class="stats__macros stack-sm">
                <p class="text-body-sm-semibold">Energie z makroživin</p>
                <NutritionLegendRow type="protein" label="Bílkoviny" :value="`${num(macroEnergy.protein, 0)} % · ${num(Number(dayRow.protein_g))} g`" />
                <NutritionLegendRow type="carbs" :value="`${num(macroEnergy.carbs, 0)} % · ${num(Number(dayRow.carbs_g))} g`" />
                <NutritionLegendRow type="fat" :value="`${num(macroEnergy.fat, 0)} % · ${num(Number(dayRow.fat_g))} g`" />
              </div>
              <p class="text-body-sm">Pitný režim {{ num(Number(dayRow.water_ml), 0) }} ml<template v-if="dayRow.target_water_ml"> z {{ num(dayRow.target_water_ml, 0) }} ml</template></p>
              <p v-if="dayRow.incomplete_entries" class="muted text-body-xs">{{ dayRow.incomplete_entries }} položek má neúplné nutriční údaje.</p>
            </section>
          </div>
          <p v-else :key="`empty-${dailyDate}`" class="card stats__card stats__daily-empty muted text-body-sm">V tento den není nic zapsáno.</p>
        </section>
      </template>

      <section v-else class="card stats__card">
        <p v-if="favoriteError" class="danger-text text-body-sm" role="alert">{{ favoriteError }}</p>
        <PageState
          :loading="performance.loading.value"
          :error="performance.error.value"
          :empty="!exerciseRows.length"
          empty-title="Zatím žádný výkon"
          empty-text="Po dokončení tréninku tu uvidíš poslední zátěž a opakování."
          @retry="performance.reload"
        >
          <StatisticsExerciseTable v-model:exercises="exerciseRows" class="stats__exercise-table" @open="router.push(`/statistiky/cviky/${$event.id}`)" />
          <p class="muted text-body-xs">U každého cviku vidíš nejlepší sérii z posledního dokončeného tréninkového dne (podle odhadovaného maxima na jedno opakování).</p>
        </PageState>
      </section>
    </div>
  </div>
</template>

<style scoped>
.stats,
.stats__panel,
.stats__daily-section,
.stats__daily {
  display: grid;
  min-width: 0;
  gap: var(--space-lg);
}

.stats__header {
  margin-bottom: 0;
}

.stats__header :deep(h1) {
  font-size: var(--font-size-heading-mobile-md);
}

.stats__tabs {
  --tab-radius: var(--radius-md);
  --tab-color: var(--color-neutral-strong);
  --tab-active-color: var(--color-pill-text);
  --tab-indicator: var(--color-pill);

  height: 52px;
  padding: var(--space-sm);
  border: 1px solid var(--color-divider);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.stats__tabs :deep(button:focus-visible) {
  outline-offset: -2px;
}

.stats__card {
  gap: var(--space-lg);
  border: 1px solid var(--color-divider);
}

.stats__section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-md) var(--space-lg);
  min-width: 0;
}

.stats__periods {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  width: 100%;
  padding: var(--space-sm);
  gap: var(--space-sm);
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
}

.stats__period {
  min-height: 44px;
  padding: 0 var(--space-sm);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-neutral-strong);
  cursor: pointer;
  white-space: nowrap;
}

.stats__period[aria-pressed='true'] {
  background: var(--color-surface);
  color: var(--color-primary-800);
  box-shadow: var(--shadow-card);
}

.stats__period[aria-pressed='false']:hover,
.stats__tabs :deep(button[aria-selected='false']:hover) {
  background: var(--color-neutral-100);
  color: var(--color-black-800);
}

.stats__weight-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.stats__weight-summary > div {
  display: grid;
  align-content: center;
  gap: var(--space-sm);
  padding: var(--space-lg);
}

.stats__weight-summary dt,
.stats__weight-summary time {
  color: var(--color-neutral-strong);
  font-size: var(--font-size-body-xs);
}

.stats__weight-summary dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.stats__weight-summary > div:last-child {
  border-inline-start: 1px solid var(--color-divider);
}

.stats__weight-latest {
  grid-column: 1 / -1;
  border-bottom: 1px solid var(--color-divider);
}

@media (width < 600px) {
  .stats__weight-latest {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .stats__weight-latest dd:last-child {
    grid-column: 2;
    grid-row: 1;
    line-height: var(--line-height-base);
  }

  .stats__weight-latest .text-heading-md-m {
    grid-column: 1 / -1;
  }
}

.stats__weight-latest .text-heading-md-m {
  color: var(--color-primary-800);
}

.stats__chart-notes {
  color: var(--color-neutral-strong);
  line-height: 1.5;
}

.stats__chart-notes summary {
  display: list-item;
  align-content: center;
  width: fit-content;
  min-height: 44px;
  cursor: pointer;
}

.stats__chart-notes p {
  padding-bottom: var(--space-md);
}

.stats__history-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-md);
  min-height: 44px;
  color: var(--color-pill-text);
  text-underline-offset: 3px;
}

.stats__history li {
  border-top: 1px solid var(--color-divider);
}

.stats__pagination :deep(.statistics-pagination__numbers) {
  flex: 0 1 auto;
  gap: var(--space-sm);
  padding: 0;
}

.stats__date {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  color: var(--color-neutral-strong);
}

.stats__date input {
  min-width: 0;
  color: var(--color-black-800);
}

.stats__daily-totals {
  align-self: start;
}

.stats__daily > .stats__meals {
  background: var(--color-surface);
  padding: var(--space-lg);
}

.stats__daily-energy {
  color: var(--color-primary-800);
}

.stats__macros {
  padding: var(--space-lg);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

@media (prefers-reduced-motion: no-preference) {
  .stats__panel > .stats__card,
  .stats__panel > .stats__daily-section,
  .stats__daily,
  .stats__daily-empty,
  .stats__exercise-table {
    animation: stats-content-appear 200ms ease-out;
  }

  .stats__weight-summary,
  .stats__history,
  .stats__chart-notes[open] p {
    animation: stats-data-appear 180ms ease-out;
  }

  .stats__period {
    transition: background-color 160ms ease-out, color 160ms ease-out, box-shadow 160ms ease-out;
  }

  @keyframes stats-content-appear {
    from {
      opacity: 0.6;
      transform: translateY(5px);
    }
  }

  @keyframes stats-data-appear {
    from {
      opacity: 0.6;
    }
  }
}

@media (min-width: 600px) {
  .stats__card {
    padding: var(--space-xl);
  }

  .stats__periods {
    width: auto;
  }

  .stats__period {
    padding-inline: var(--space-md);
  }

  .stats__weight-summary {
    grid-template-columns: 1.2fr 1fr 1fr;
  }

  .stats__weight-latest {
    grid-column: auto;
    border-bottom: 0;
    border-inline-end: 1px solid var(--color-divider);
  }

  .stats__daily {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stats__daily > .stats__meals {
    padding: var(--space-xl);
  }
}
</style>
