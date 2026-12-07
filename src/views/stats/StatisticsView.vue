<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
import { addDays, isIsoDate } from '../../lib/dates'
import { kcal, num } from '../../lib/format'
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
const trend = computed(() => movingAverage(points.value))
const weightChange = computed(() => {
  const p = points.value
  return p.length >= 2 ? p[p.length - 1]!.value - p[0]!.value : null
})
const historyPages = computed(() => Math.max(1, Math.ceil((history.data.value?.total ?? 0) / WEIGHT_PAGE)))

async function changeHistoryPage(p: number) {
  historyPage.value = p
  await history.reload()
}

// Nutrition (#24) ------------------------------------------------------------------
const nutritionDay = ref(isIsoDate(route.query.den) ? route.query.den : today())
const metric = ref('Energie z makroživin')
const nutrition = useLoader(() => getNutritionStats(addDays(nutritionDay.value, -6), nutritionDay.value))
watch([tab, nutritionDay], () => tab.value === 'nutrition' && void nutrition.reload(), { immediate: true })

function selectNutritionDay(event: Event) {
  const input = event.target as HTMLInputElement
  if (isIsoDate(input.value) && input.value <= today()) nutritionDay.value = input.value
  else input.value = nutritionDay.value
}

const dayRow = computed(() => nutrition.data.value?.find((row) => row.day === nutritionDay.value) ?? null)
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
  <div class="stack">
    <PageHeader title="Statistiky" />
    <StatisticsTabs v-model="tab" class="stats__mobile-control" />
    <StatisticsTabs v-model="tab" class="stats__desktop-control" presentation="tabs" />

    <template v-if="tab === 'weight'">
      <div class="row" role="group" aria-label="Období">
        <button v-for="p in PERIODS" :key="p.value" type="button" class="chip" :aria-pressed="period === p.value" @click="period = p.value">{{ p.label }}</button>
      </div>
      <PageState :loading="series.loading.value" :error="series.error.value" @retry="series.reload">
        <section class="card" aria-labelledby="weight-chart-title">
          <h2 id="weight-chart-title" class="text-body-md-semibold">Tělesná hmotnost</h2>
          <StatisticsWeightChart
            metric="bodyweight"
            :points="points"
            :date-from="points[0]?.date"
            :date-to="points[points.length - 1]?.date"
            empty-title="Žádná měření"
            empty-text="Zapiš si hmotnost v Zápisu."
          />
          <p v-if="points.length" class="text-body-sm">
            Poslední {{ num(points[points.length - 1]!.value) }} kg
            <template v-if="weightChange != null"> · změna za období {{ weightChange > 0 ? '+' : '' }}{{ num(weightChange) }} kg</template>
            <template v-if="trend.length"> · 7denní průměr {{ num(trend[trend.length - 1]!.value) }} kg</template>
          </p>
          <p class="muted text-body-xs">
            Graf používá poslední měření každého dne podle tvého časového pásma; dny bez měření se vynechávají (nejsou nula).
            7denní průměr je průměr měření za posledních 7 kalendářních dnů.
          </p>
        </section>
      </PageState>
      <section class="card" aria-labelledby="weight-list-title">
        <h2 id="weight-list-title" class="text-body-md-semibold">Historie měření</h2>
        <PageState :loading="history.loading.value" :error="history.error.value" :empty="!history.data.value?.rows.length" empty-title="V tomto období nic" @retry="history.reload">
          <StatisticsHistoryRow v-for="w in history.data.value?.rows" :key="w.id" :date="w.measured_on" :weight-kg="Number(w.weight_kg)" />
          <StatisticsPagination v-if="historyPages > 1" :model-value="historyPage" :page-count="historyPages" @update:model-value="changeHistoryPage" />
        </PageState>
        <RouterLink to="/zapis/vaha" class="text-body-sm">Upravit měření</RouterLink>
      </section>
    </template>

    <template v-else-if="tab === 'nutrition'">
      <label class="row stats__date text-body-sm">
        <span>Datum přehledu</span>
        <input :value="nutritionDay" type="date" class="select" :max="today()" @change="selectNutritionDay" />
      </label>
      <PageState :loading="nutrition.loading.value" :error="nutrition.error.value" @retry="nutrition.reload">
        <NutritionWeekChart v-model="metric" :days="nutrition.data.value ?? []" />
        <section aria-labelledby="daily-stats-title" class="stack-sm">
          <h2 id="daily-stats-title" class="text-body-md-semibold">Denní přehled</h2>
          <div v-if="dayRow?.entries" class="stats__daily">
            <NutritionMealChart :day="dayRow" />
            <section class="stats__daily-totals stack-sm" aria-labelledby="daily-totals-title">
              <h3 id="daily-totals-title" class="text-body-sm-semibold">Denní součet</h3>
              <p class="text-body-lg-semibold">{{ kcal(dayRow.energy_kcal) }}<template v-if="dayRow.target_kcal"> z {{ kcal(dayRow.target_kcal) }}</template></p>
              <p v-if="dayRow.target_kcal" class="text-body-sm">Zbývá {{ kcal(Math.max(0, dayRow.target_kcal - dayRow.energy_kcal)) }} do cíle.</p>
              <template v-if="macroEnergy">
                <p class="text-body-sm-semibold">Energie z makroživin</p>
                <NutritionLegendRow type="protein" label="Bílkoviny" :value="`${num(macroEnergy.protein, 0)} % · ${num(Number(dayRow.protein_g))} g`" />
                <NutritionLegendRow type="carbs" :value="`${num(macroEnergy.carbs, 0)} % · ${num(Number(dayRow.carbs_g))} g`" />
                <NutritionLegendRow type="fat" :value="`${num(macroEnergy.fat, 0)} % · ${num(Number(dayRow.fat_g))} g`" />
              </template>
              <p class="text-body-sm">Pitný režim {{ num(Number(dayRow.water_ml), 0) }} ml<template v-if="dayRow.target_water_ml"> z {{ num(dayRow.target_water_ml, 0) }} ml</template></p>
              <p v-if="dayRow.incomplete_entries" class="muted text-body-xs">{{ dayRow.incomplete_entries }} položek má neúplné nutriční údaje.</p>
            </section>
          </div>
          <p v-else class="stats__daily-totals muted text-body-sm">V tento den není nic zapsáno.</p>
        </section>
      </PageState>
    </template>

    <template v-else>
      <p v-if="favoriteError" class="danger-text text-body-sm" role="alert">{{ favoriteError }}</p>
      <PageState
        :loading="performance.loading.value"
        :error="performance.error.value"
        :empty="!exerciseRows.length"
        empty-title="Zatím žádný výkon"
        empty-text="Po dokončení tréninku tu uvidíš poslední zátěž a opakování."
        @retry="performance.reload"
      >
        <section class="card">
          <StatisticsExerciseTable v-model:exercises="exerciseRows" @open="router.push(`/statistiky/cviky/${$event.id}`)" />
          <p class="muted text-body-xs">Poslední výkon = nejlepší série (podle e1RM) z posledního tréninkového dne. Započítávají se jen ukončené tréninky.</p>
        </section>
      </PageState>
    </template>
  </div>
</template>

<style scoped>
.stats__desktop-control {
  display: none;
}

.stats__date {
  flex-wrap: nowrap;
  justify-content: space-between;
  min-width: 0;
}

.stats__date input {
  min-width: 0;
}

.stats__daily {
  display: grid;
  gap: var(--space-lg);
}

.stats__daily-totals {
  align-self: start;
  min-width: 0;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

@media (min-width: 1024px) {
  .stats__mobile-control {
    display: none;
  }

  .stats__desktop-control {
    display: flex;
  }

  .stats__daily {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
