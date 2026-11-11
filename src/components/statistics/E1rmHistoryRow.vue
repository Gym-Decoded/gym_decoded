<script setup lang="ts">
import { computed } from 'vue'
import InfoIcon from './InfoIcon.vue'
import { brzyckiE1rm, formatDate, formatKg, type E1rmRecordDetail } from './statistics'

const props = withDefaults(
  defineProps<{
    /** ISO date of the day (YYYY-MM-DD). */
    date?: string
    /** Actual load of the best set of the day. */
    loadKg?: number
    /** Repetitions of that set (Brzycki is valid for 1–36). */
    reps?: number
  }>(),
  {
    date: '2026-11-07',
    loadKg: 20,
    reps: 10,
  },
)

const emit = defineEmits<{ info: [detail: E1rmRecordDetail] }>()

const dateLabel = computed(() => formatDate(props.date))
const e1rm = computed(() => brzyckiE1rm(props.loadKg, props.reps))
const valueLabel = computed(() => formatKg(e1rm.value))

function openDetail() {
  emit('info', { date: props.date, loadKg: props.loadKg, reps: props.reps, e1rmKg: e1rm.value })
}
</script>

<template>
  <div class="e1rm-history-row">
    <time class="e1rm-history-row__date text-body-sm" :datetime="date">{{ dateLabel }}</time>
    <span class="e1rm-history-row__value text-body-sm-semibold">{{ valueLabel }}</span>
    <button
      type="button"
      class="e1rm-history-row__info"
      :aria-label="`Detail záznamu ${dateLabel}`"
      aria-haspopup="dialog"
      @click="openDetail"
    >
      <InfoIcon />
    </button>
  </div>
</template>

<style scoped>
.e1rm-history-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-sm) 0;
}

.e1rm-history-row__date {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-black-800);
}

.e1rm-history-row__value {
  flex-shrink: 0;
  color: var(--color-primary-800);
  white-space: nowrap;
}

.e1rm-history-row__info {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.e1rm-history-row__info:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
