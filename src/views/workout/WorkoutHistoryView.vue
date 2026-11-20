<script setup lang="ts">
import { computed, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import StatisticsPagination from '../../components/statistics/StatisticsPagination.vue'
import { useLoader } from '../../lib/mutation'
import { formatDate } from '../../lib/dates'
import { duration, num } from '../../lib/format'
import { HISTORY_PAGE, getHistory } from '../../lib/api/workouts'

const page = ref(1)
const history = useLoader(() => getHistory(page.value))
void history.reload()

const pageCount = computed(() => Math.max(1, Math.ceil((history.data.value?.total ?? 0) / HISTORY_PAGE)))

async function changePage(p: number) {
  page.value = p
  await history.reload()
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Historie tréninků" back="/trenink" back-label="Tréninky" />
    <PageState
      :loading="history.loading.value"
      :error="history.error.value"
      :empty="!history.data.value?.rows.length"
      empty-title="Zatím žádný dokončený trénink"
      empty-text="Po dokončení tréninku ho najdeš tady."
      @retry="history.reload"
    >
      <ul class="list-reset card">
        <li v-for="h in history.data.value?.rows" :key="h.session_id" class="list-row">
          <RouterLink :to="`/trenink/historie/${h.session_id}`" class="stack-sm" style="gap: 2px">
            <span class="text-body-sm-semibold">{{ h.name }}</span>
            <span class="muted text-body-xs">
              {{ formatDate(h.performed_on) }} · {{ h.exercise_count }} cviků · {{ h.set_count }} sérií · {{ num(h.volume_kg, 0) }} kg objem
            </span>
          </RouterLink>
          <span class="text-body-xs">
            <span v-if="h.status === 'aborted'" class="badge badge--almost">Ukončeno předčasně</span>
            {{ duration(h.duration_seconds) }}
          </span>
        </li>
      </ul>
      <StatisticsPagination v-if="pageCount > 1" :model-value="page" :page-count="pageCount" @update:model-value="changePage" />
    </PageState>
  </div>
</template>
