<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import StatisticsWeightChart from '../../components/statistics/StatisticsWeightChart.vue'
import E1rmHistoryRow from '../../components/statistics/E1rmHistoryRow.vue'
import type { E1rmRecordDetail } from '../../components/statistics/statistics'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useLoader } from '../../lib/mutation'
import { formatDate } from '../../lib/dates'
import { num } from '../../lib/format'
import { getE1rmHistory, getExercise } from '../../lib/api/workouts'

const route = useRoute()
const id = computed(() => Number(route.params.id))

const data = useLoader(async () => {
  const [exercise, history] = await Promise.all([getExercise(id.value), getE1rmHistory(id.value, null, null)])
  return { exercise, history }
})
void data.reload()

const points = computed(() =>
  (data.data.value?.history ?? []).filter((h) => h.e1rm_kg != null).map((h) => ({ date: h.day, value: Number(h.e1rm_kg) })),
)
const rows = computed(() => [...(data.data.value?.history ?? [])].reverse())

const info = ref<E1rmRecordDetail | null>(null)
const infoOpen = computed({ get: () => info.value !== null, set: (v) => { if (!v) info.value = null } })
</script>

<template>
  <div class="stack">
    <PageState :loading="data.loading.value" :error="data.error.value" :empty="!!data.data.value && !data.data.value.exercise" empty-title="Cvik nebyl nalezen" @retry="data.reload">
      <template v-if="data.data.value?.exercise">
        <PageHeader :title="data.data.value.exercise.name" back="/statistiky?tab=exercises" back-label="Statistiky" />
        <section class="card" aria-labelledby="e1rm-title">
          <h2 id="e1rm-title" class="text-body-md-semibold">Odhad maxima na 1 opakování (e1RM)</h2>
          <StatisticsWeightChart
            metric="e1rm"
            :points="points"
            :date-from="points[0] ? formatDate(points[0].date) : undefined"
            :date-to="points.length ? formatDate(points[points.length - 1]!.date) : undefined"
            empty-title="Zatím žádná data"
            empty-text="e1RM se počítá ze sérií se zátěží 1–36 opakování v ukončených trénincích."
          />
          <p class="muted text-body-xs">
            Brzycki: e1RM = zátěž × 36 / (37 − opakování), z nejlepší série dne. Série s vlastní vahou (0 kg) nebo nad 36 opakování mají odhad neznámý.
          </p>
        </section>
        <section class="card" aria-labelledby="e1rm-history-title">
          <h2 id="e1rm-history-title" class="text-body-md-semibold">Historie</h2>
          <p v-if="!rows.length" class="muted text-body-sm">Cvik zatím nemáš v žádném dokončeném tréninku.</p>
          <E1rmHistoryRow
            v-for="r in rows"
            :key="r.day"
            :date="r.day"
            :load-kg="Number(r.load_kg)"
            :reps="r.reps"
            @info="info = $event"
          />
        </section>
      </template>
    </PageState>
    <AppDialog v-model:open="infoOpen" title="Výpočet e1RM">
      <p v-if="info" class="text-body-sm">
        {{ formatDate(info.date) }}: {{ num(info.loadKg) }} kg × {{ info.reps }} opakování<br />
        <template v-if="info.e1rmKg != null">{{ num(info.loadKg) }} × 36 / (37 − {{ info.reps }}) = <strong>{{ num(info.e1rmKg) }} kg</strong></template>
        <template v-else>Pro tuto sérii nelze e1RM spolehlivě odhadnout.</template>
      </p>
    </AppDialog>
  </div>
</template>
