<script setup lang="ts">
import { computed, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import StatisticsPagination from '../../components/statistics/StatisticsPagination.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import { useLoader } from '../../lib/mutation'
import { formatLongDate, formatMonthYear } from '../../lib/dates'
import { duration, num, plural } from '../../lib/format'
import { HISTORY_PAGE, getHistory } from '../../lib/api/workouts'

const page = ref(1)
const history = useLoader(() => getHistory(page.value))
void history.reload()

const pageCount = computed(() => Math.max(1, Math.ceil((history.data.value?.total ?? 0) / HISTORY_PAGE)))
const months = computed(() => {
  const rows = history.data.value?.rows ?? []
  const byMonth: Record<string, typeof rows> = {}
  for (const row of rows) {
    const monthRows = (byMonth[row.performed_on.slice(0, 7)] ??= [])
    monthRows.push(row)
  }
  return byMonth
})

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
      <section v-for="(rows, month) in months" :key="month" class="history-month" :aria-labelledby="`history-${month}`">
        <h2 :id="`history-${month}`" class="text-body-md-semibold">{{ formatMonthYear(`${month}-01`) }}</h2>
        <ul class="list-reset history">
          <li v-for="h in rows" :key="h.session_id">
            <RouterLink :to="`/trenink/historie/${h.session_id}`" class="history-card">
              <span class="history-card__icon" aria-hidden="true"><AppIcon name="dumbbell" :width="22" /></span>
              <span class="history-card__body">
                <span class="history-card__title">
                  <span class="text-body-md-semibold">{{ h.name }}</span>
                  <span v-if="h.status === 'aborted'" class="badge badge--almost">Ukončeno předčasně</span>
                </span>
                <span class="history-card__date text-body-xs">{{ formatLongDate(h.performed_on) }}</span>
                <span class="history-card__stats text-body-xs-semibold">
                  <span>{{ duration(h.duration_seconds) }}</span>
                  <span>{{ h.exercise_count }} {{ plural(h.exercise_count, 'cvik', 'cviky', 'cviků') }}</span>
                  <span>{{ h.set_count }} {{ plural(h.set_count, 'série', 'série', 'sérií') }}</span>
                  <span>{{ num(h.volume_kg, 0) }} kg objem</span>
                  <span v-if="h.energy_kcal != null">~{{ num(h.energy_kcal, 0) }} kcal</span>
                </span>
              </span>
              <AppIcon class="history-card__chevron" name="arrow-sm" />
            </RouterLink>
          </li>
        </ul>
      </section>
      <StatisticsPagination v-if="pageCount > 1" :model-value="page" :page-count="pageCount" @update:model-value="changePage" />
    </PageState>
  </div>
</template>

<style scoped>
.history-month {
  display: grid;
  gap: var(--space-md);
}

.history-month + .history-month {
  margin-top: var(--space-xl);
}

.history-month h2::first-letter {
  text-transform: uppercase;
}

.history {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.history > li + li {
  border-top: 1px solid var(--color-divider);
}

.history-card {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-lg);
  color: var(--color-black-800);
  text-decoration: none;
  transition: background-color 0.15s ease;
}

.history-card:hover {
  background: var(--color-neutral-100);
}

.history > li:first-child .history-card {
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}

.history > li:last-child .history-card {
  border-end-start-radius: var(--radius-lg);
  border-end-end-radius: var(--radius-lg);
}

.history-card__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 22px;
  background: var(--color-primary-100);
  color: var(--color-primary-main);
}

.history-card__body {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: var(--space-sm);
  min-width: 0;
}

.history-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm);
  overflow-wrap: anywhere;
}

.history-card__date {
  color: var(--color-neutral-strong);
}

.history-card__date::first-letter {
  text-transform: uppercase;
}

.history-card__stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm) var(--space-md);
  color: var(--color-neutral-strong);
}

.history-card__stats > span {
  white-space: nowrap;
}

/* arrow-sm points down; rotated it reads as "open detail". */
.history-card__chevron {
  flex-shrink: 0;
  color: var(--color-neutral-muted);
  transform: rotate(-90deg);
}
</style>
