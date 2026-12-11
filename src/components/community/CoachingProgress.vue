<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import PageState from '../app/PageState.vue'
import AppIcon from '../base/AppIcon.vue'
import StatisticsWeightChart from '../statistics/StatisticsWeightChart.vue'
import { getCoachingProgress } from '../../lib/api/coaching'
import { refreshCoachingWhileVisible } from '../../lib/coaching'
import { formatDate } from '../../lib/dates'
import { duration, grams, kcal, kg, num, plural } from '../../lib/format'
import { useLoader } from '../../lib/mutation'

const props = defineProps<{ relationshipId: string }>()
const periods = [7, 30, 90] as const
const period = ref<(typeof periods)[number]>(30)
const { data, error, loading, reload } = useLoader(() => getCoachingProgress(props.relationshipId, period.value))

watch([() => props.relationshipId, period], () => {
  data.value = null
  void reload()
}, { immediate: true })
watch(error, (value) => { if (value) data.value = null })
refreshCoachingWhileVisible(reload)

const points = computed(() => data.value?.weight?.series.map(({ day, weight_kg }) => ({
  date: day,
  value: weight_kg,
})) ?? [])
const change = computed(() => {
  if (points.value.length < 2) return null
  const delta = points.value.at(-1)!.value - points.value[0]!.value
  return Math.round(delta * 10) / 10
})
</script>

<template>
  <div class="stack">
    <header class="progress-header">
      <div>
        <h2 class="text-body-lg-semibold">Statistiky klienta</h2>
        <p v-if="data" class="muted text-body-sm">{{ formatDate(data.from) }} – {{ formatDate(data.to) }}</p>
      </div>
      <div class="progress-periods" role="group" aria-label="Období statistik">
        <button
          v-for="days in periods"
          :key="days"
          type="button"
          class="text-body-xs-semibold"
          :aria-pressed="period === days"
          @click="period = days"
        >{{ days }} dní</button>
      </div>
    </header>

    <PageState :loading="loading && !data" :error="error" loading-text="Načítám statistiky…" @retry="reload">
      <template v-if="data">
        <section class="card progress-weight stack-sm" aria-labelledby="coaching-weight">
          <div class="progress-title">
            <span class="progress-icon"><AppIcon name="scale" :width="18" /></span>
            <h3 id="coaching-weight" class="text-body-md-semibold">Tělesná hmotnost</h3>
          </div>
          <p v-if="!data.weight" class="muted text-body-sm">Klient váhu nesdílí.</p>
          <p v-else-if="!data.weight.latest" class="muted text-body-sm">Klient zatím nezapsal žádnou váhu.</p>
          <template v-else>
            <div class="progress-weight__summary">
              <div>
                <p class="text-heading-sm-m">{{ kg(data.weight.latest.weight_kg) }}</p>
                <p class="muted text-body-xs">Poslední měření · {{ formatDate(data.weight.latest.day) }}</p>
              </div>
              <div v-if="change !== null" class="progress-weight__change">
                <p class="text-body-sm-semibold">{{ change > 0 ? '+' : '' }}{{ kg(change) }}</p>
                <p class="muted text-body-xs">Změna v období</p>
              </div>
            </div>
            <StatisticsWeightChart
              v-if="points.length"
              layout="dashboard"
              :points="points"
              :date-from="data.from"
              :date-to="data.to"
            />
            <p v-else class="muted text-body-sm">Ve vybraném období nejsou žádná měření.</p>
          </template>
        </section>

        <div class="progress-grid">
          <section class="card stack-sm" aria-labelledby="coaching-workout-progress">
            <div class="progress-title">
              <span class="progress-icon"><AppIcon name="dumbbell" :width="20" /></span>
              <h3 id="coaching-workout-progress" class="text-body-md-semibold">Trénink</h3>
            </div>
            <p v-if="!data.workouts" class="muted text-body-sm">Klient tréninky nesdílí.</p>
            <p v-else-if="!data.workouts.completed" class="muted text-body-sm">V tomto období nejsou dokončené tréninky.</p>
            <dl v-else class="progress-metrics">
              <div><dt>Dokončené tréninky</dt><dd>{{ num(data.workouts.completed, 0) }}</dd></div>
              <div><dt>Čas celkem</dt><dd>{{ duration(data.workouts.duration_seconds) }}</dd></div>
              <div><dt>Zapsané série</dt><dd>{{ num(data.workouts.sets, 0) }}</dd></div>
            </dl>
          </section>

          <section class="card stack-sm" aria-labelledby="coaching-nutrition-progress">
            <div class="progress-title">
              <span class="progress-icon"><AppIcon name="burger" :width="19" /></span>
              <h3 id="coaching-nutrition-progress" class="text-body-md-semibold">Výživa</h3>
            </div>
            <p v-if="!data.nutrition" class="muted text-body-sm">Klient jídelníček nesdílí.</p>
            <p v-else-if="!data.nutrition.logged_days" class="muted text-body-sm">V tomto období nejsou zapsaná žádná jídla.</p>
            <template v-else>
              <p class="muted text-body-xs">
                Denní průměr · {{ data.nutrition.logged_days }} {{ plural(data.nutrition.logged_days, 'den se zápisem', 'dny se zápisem', 'dní se zápisem') }}
              </p>
              <dl class="progress-metrics">
                <div><dt>Energie</dt><dd>{{ kcal(data.nutrition.average_kcal) }}</dd></div>
                <div><dt>Bílkoviny</dt><dd>{{ grams(data.nutrition.average_protein_g) }}</dd></div>
                <div><dt>Sacharidy</dt><dd>{{ grams(data.nutrition.average_carbs_g) }}</dd></div>
                <div><dt>Tuky</dt><dd>{{ grams(data.nutrition.average_fat_g) }}</dd></div>
              </dl>
            </template>
          </section>
        </div>
      </template>
    </PageState>
  </div>
</template>

<style scoped>
.progress-header,
.progress-weight__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm) var(--space-lg);
}

.progress-periods {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.progress-periods button {
  min-height: 44px;
  padding: 0 var(--space-md);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-neutral-strong);
  cursor: pointer;
  white-space: nowrap;
}

.progress-periods button[aria-pressed="true"] {
  background: var(--color-surface);
  color: var(--color-primary-700);
  box-shadow: var(--shadow-card);
}

.progress-weight {
  border-inline-start: 4px solid var(--color-nutrient-fats);
}

.progress-title {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.progress-icon {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: var(--radius-sm);
  color: var(--color-neutral-strong);
  background: color-mix(in srgb, var(--color-nutrient-fats) 15%, var(--color-surface));
}

.progress-weight__change {
  padding: var(--space-xs) var(--space-sm);
  border-radius: var(--radius-sm);
  background: var(--color-neutral-100);
}

.progress-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
  gap: var(--space-md);
  align-items: start;
}

.progress-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
  gap: var(--space-md) var(--space-sm);
  margin: 0;
  padding-top: var(--space-sm);
  border-top: 1px solid var(--color-divider);
}

.progress-metrics dt {
  font-size: var(--font-size-body-xs);
  color: var(--color-neutral-strong);
}

.progress-metrics dd {
  margin: 0;
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
}
</style>
