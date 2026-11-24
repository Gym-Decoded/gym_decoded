<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatisticsTabs from '../../components/statistics/StatisticsTabs.vue'
import StatisticsWeightChart from '../../components/statistics/StatisticsWeightChart.vue'
import StatisticsHistoryRow from '../../components/statistics/StatisticsHistoryRow.vue'
import StatisticsPagination from '../../components/statistics/StatisticsPagination.vue'
import StatisticsExerciseTable from '../../components/statistics/StatisticsExerciseTable.vue'
import NutritionPeriod from '../../components/statistics/NutritionPeriod.vue'
import NutritionChartSelector from '../../components/statistics/NutritionChartSelector.vue'
import NutritionLegendRow from '../../components/statistics/NutritionLegendRow.vue'
import type { ExerciseStatistics } from '../../components/statistics/statistics'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { addDays, formatDayMonth, isIsoDate, weekdayShort } from '../../lib/dates'
import { num } from '../../lib/format'
import { averageOfLogged, movingAverage } from '../../lib/stats'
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
const nutritionPeriod = ref<'day' | 'week'>('day')
const nutritionDay = ref(isIsoDate(route.query.den) ? route.query.den : today())
const metric = ref('Kalorie')
const metricOpen = ref(false)
const nutrition = useLoader(() =>
  nutritionPeriod.value === 'day' ? getNutritionStats(nutritionDay.value, nutritionDay.value) : getNutritionStats(addDays(nutritionDay.value, -6), nutritionDay.value),
)
watch([tab, nutritionPeriod, nutritionDay], () => tab.value === 'nutrition' && void nutrition.reload(), { immediate: true })

const METRICS: Record<string, { key: 'energy_kcal' | 'protein_g' | 'carbs_g' | 'fat_g'; target: 'target_kcal' | 'target_protein_g' | 'target_carbs_g' | 'target_fat_g'; unit: string }> = {
  Kalorie: { key: 'energy_kcal', target: 'target_kcal', unit: 'kcal' },
  'Energie z makroživin': { key: 'energy_kcal', target: 'target_kcal', unit: 'kcal' },
  Protein: { key: 'protein_g', target: 'target_protein_g', unit: 'g' },
  Sacharidy: { key: 'carbs_g', target: 'target_carbs_g', unit: 'g' },
  Tuky: { key: 'fat_g', target: 'target_fat_g', unit: 'g' },
}
const metricDef = computed(() => METRICS[metric.value] ?? METRICS.Kalorie!)

const dayRow = computed(() => nutrition.data.value?.[0] ?? null)
const weekRows = computed(() =>
  (nutrition.data.value ?? []).map((r) => ({
    day: r.day,
    logged: r.entries > 0,
    value: r.entries > 0 ? Number(r[metricDef.value.key]) : null,
    target: r[metricDef.value.target],
    water: Number(r.water_ml),
  })),
)
const weekAverage = computed(() => averageOfLogged(weekRows.value.map((r) => ({ day: r.day, value: r.value }))))
const weekMax = computed(() => Math.max(1, ...weekRows.value.map((r) => Math.max(r.value ?? 0, r.target ?? 0))))
const loggedDays = computed(() => weekRows.value.filter((r) => r.logged).length)
const macroEnergy = computed(() => {
  const r = dayRow.value
  if (!r) return null
  const p = Number(r.protein_g) * 4
  const c = Number(r.carbs_g) * 4
  const f = Number(r.fat_g) * 9
  const total = p + c + f
  return total > 0 ? { protein: (p / total) * 100, carbs: (c / total) * 100, fats: (f / total) * 100 } : null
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
    <StatisticsTabs v-model="tab" label="Statistiky" presentation="tabs" />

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
      <div class="row-between">
        <NutritionPeriod v-model="nutritionPeriod" label="Období" presentation="tabs" />
        <label class="row text-body-sm">
          <span>{{ nutritionPeriod === 'day' ? 'Den' : 'Týden končící' }}</span>
          <input v-model="nutritionDay" type="date" class="select" :max="today()" />
        </label>
      </div>
      <PageState :loading="nutrition.loading.value" :error="nutrition.error.value" @retry="nutrition.reload">
        <section v-if="nutritionPeriod === 'day' && dayRow" class="card" aria-label="Denní přehled">
          <p v-if="dayRow.entries === 0" class="muted text-body-sm">V tento den není nic zapsáno.</p>
          <template v-else>
            <p class="text-body-lg-semibold">{{ num(Number(dayRow.energy_kcal), 0) }} kcal<template v-if="dayRow.target_kcal"> z {{ dayRow.target_kcal }} kcal</template></p>
            <p v-if="dayRow.target_kcal" class="text-body-sm">Zbývá {{ num(Math.max(0, dayRow.target_kcal - Number(dayRow.energy_kcal)), 0) }} kcal do cíle.</p>
            <NutritionLegendRow type="breakfast" label="Snídaně" :value="`${num(Number(dayRow.breakfast_kcal), 0)} kcal`" />
            <NutritionLegendRow type="lunch" label="Oběd" :value="`${num(Number(dayRow.lunch_kcal), 0)} kcal`" />
            <NutritionLegendRow type="dinner" label="Večeře" :value="`${num(Number(dayRow.dinner_kcal), 0)} kcal`" />
            <p class="text-body-sm">Svačiny {{ num(Number(dayRow.snack_kcal), 0) }} kcal</p>
            <template v-if="macroEnergy">
              <h3 class="text-body-sm-semibold">Energie z makroživin</h3>
              <NutritionLegendRow type="protein" label="Bílkoviny" :value="`${num(macroEnergy.protein, 0)} % · ${num(Number(dayRow.protein_g))} g`" />
              <NutritionLegendRow type="carbs" label="Sacharidy" :value="`${num(macroEnergy.carbs, 0)} % · ${num(Number(dayRow.carbs_g))} g`" />
              <NutritionLegendRow type="fats" label="Tuky" :value="`${num(macroEnergy.fats, 0)} % · ${num(Number(dayRow.fat_g))} g`" />
            </template>
            <p class="text-body-sm">Pitný režim {{ num(Number(dayRow.water_ml), 0) }} ml<template v-if="dayRow.target_water_ml"> z {{ dayRow.target_water_ml }} ml</template></p>
            <p v-if="dayRow.incomplete_entries" class="muted text-body-xs">{{ dayRow.incomplete_entries }} položek má neúplné nutriční údaje.</p>
          </template>
        </section>

        <section v-else-if="nutritionPeriod === 'week'" class="card" aria-label="Týdenní přehled">
          <NutritionChartSelector v-model="metric" v-model:open="metricOpen" :options="['Kalorie', 'Protein', 'Sacharidy', 'Tuky']" />
          <p class="text-body-md-semibold">
            Denní průměr {{ weekAverage != null ? `${num(weekAverage, 0)} ${metricDef.unit}` : '—' }}
            <span class="muted text-body-xs">(z {{ loggedDays }} {{ loggedDays === 1 ? 'dne' : 'dnů' }} se zápisem)</span>
          </p>
          <ul class="list-reset week-chart">
            <li v-for="r in weekRows" :key="r.day" class="week-chart__row">
              <span class="text-body-xs week-chart__label">{{ weekdayShort(r.day) }} {{ formatDayMonth(r.day) }}</span>
              <span class="week-chart__track" aria-hidden="true">
                <span v-if="r.value != null" class="week-chart__bar" :style="{ width: `${(r.value / weekMax) * 100}%` }" />
                <span v-if="r.target" class="week-chart__target" :style="{ left: `${(r.target / weekMax) * 100}%` }" />
              </span>
              <span class="text-body-xs week-chart__value">{{ r.value != null ? `${num(r.value, 0)} ${metricDef.unit}` : 'bez zápisu' }}</span>
            </li>
          </ul>
          <p class="muted text-body-xs">
            Průměr počítá jen dny se zápisem; den bez zápisu není nula. Svislá čárka je cíl platný v daný den. Hodnoty vycházejí z uložených
            záznamů deníku, ne z aktuálního katalogu.
          </p>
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
.week-chart {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.week-chart__row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 96px;
  align-items: center;
  gap: var(--space-md);
}

.week-chart__track {
  position: relative;
  height: 14px;
  border-radius: var(--radius-full);
  background: var(--color-neutral-200);
}

.week-chart__bar {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: var(--radius-full);
  background: var(--color-nutrient-kcal);
}

.week-chart__target {
  position: absolute;
  top: -3px;
  width: 2px;
  height: 20px;
  background: var(--color-black-800);
}

.week-chart__value {
  text-align: right;
}
</style>
