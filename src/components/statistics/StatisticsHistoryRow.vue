<script setup lang="ts">
import { computed } from 'vue'
import { formatDate, formatKg } from './statistics'

const props = withDefaults(
  defineProps<{
    /** ISO date of the daily record (YYYY-MM-DD). History lists are sorted by date, newest first. */
    date?: string
    /** Body weight or exercise load in kg. */
    weightKg?: number
  }>(),
  {
    date: '2026-11-07',
    weightKg: 20,
  },
)

const dateLabel = computed(() => formatDate(props.date))
const valueLabel = computed(() => formatKg(props.weightKg))
</script>

<template>
  <div class="statistics-history-row">
    <time class="statistics-history-row__date text-body-sm" :datetime="date">{{ dateLabel }}</time>
    <span class="statistics-history-row__value text-body-sm-semibold">{{ valueLabel }}</span>
  </div>
</template>

<style scoped>
.statistics-history-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: 12px 0;
}

.statistics-history-row__date {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-black-800);
}

.statistics-history-row__value {
  flex-shrink: 0;
  color: var(--color-primary-800);
  white-space: nowrap;
}
</style>
