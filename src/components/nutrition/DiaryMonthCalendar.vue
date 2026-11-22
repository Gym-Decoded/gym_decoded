<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import { addDays, endOfMonth, formatLongDate, formatMonthYear, shiftMonth, startOfMonth, weekday } from '../../lib/dates'

const props = withDefaults(
  defineProps<{
    /** Today's date (YYYY-MM-DD) in the user's time zone. */
    today: string
    /** Days of the shown month that have diary entries. */
    loggedDays?: readonly string[]
  }>(),
  { loggedDays: () => [] },
)

/** Selected day (YYYY-MM-DD). */
const selected = defineModel<string>({ required: true })
/** Any day of the displayed month. */
const month = defineModel<string>('month', { required: true })

const emit = defineEmits<{ close: [] }>()

const WEEKDAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']

const first = computed(() => startOfMonth(month.value))
const leadingBlanks = computed(() => weekday(first.value) - 1)
const days = computed(() => {
  const last = endOfMonth(first.value)
  const result: string[] = []
  for (let d = first.value; d <= last; d = addDays(d, 1)) result.push(d)
  return result
})
const logged = computed(() => new Set(props.loggedDays))

function pick(day: string) {
  selected.value = day
  emit('close')
}
</script>

<template>
  <section class="month-calendar" aria-label="Kalendář deníku" @keydown.esc="emit('close')">
    <div class="month-calendar__header">
      <button type="button" class="month-calendar__nav month-calendar__nav--prev" aria-label="Předchozí měsíc" @click="month = shiftMonth(month, -1)">
        <AppIcon name="arrow-sm" />
      </button>
      <h2 class="month-calendar__title text-body-md-semibold" aria-live="polite">{{ formatMonthYear(first) }}</h2>
      <button type="button" class="month-calendar__nav month-calendar__nav--next" aria-label="Další měsíc" @click="month = shiftMonth(month, 1)">
        <AppIcon name="arrow-sm" />
      </button>
    </div>

    <div class="month-calendar__grid">
      <span v-for="label in WEEKDAYS" :key="label" class="month-calendar__weekday text-body-xs" aria-hidden="true">{{ label }}</span>
      <span v-for="n in leadingBlanks" :key="`blank-${n}`" aria-hidden="true" />
      <button
        v-for="day in days"
        :key="day"
        type="button"
        class="month-calendar__day text-body-sm"
        :class="{
          'month-calendar__day--selected': day === selected,
          'month-calendar__day--today': day === today,
          'month-calendar__day--logged': logged.has(day),
        }"
        :aria-label="`${formatLongDate(day)}, ${logged.has(day) ? 'zapsáno' : 'bez záznamu'}`"
        :aria-pressed="day === selected"
        :aria-current="day === today ? 'date' : undefined"
        @click="pick(day)"
      >
        {{ Number(day.slice(8)) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.month-calendar {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  max-width: 420px;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.month-calendar__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.month-calendar__title {
  color: var(--color-primary-900);
}

.month-calendar__nav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-black-900);
  cursor: pointer;
}

.month-calendar__nav--prev :deep(.app-icon) {
  transform: rotate(90deg);
}

.month-calendar__nav--next :deep(.app-icon) {
  transform: rotate(-90deg);
}

.month-calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: var(--space-xs) 0;
  justify-items: center;
}

.month-calendar__weekday {
  color: var(--color-neutral-muted);
}

.month-calendar__day {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 20px;
  background: transparent;
  color: var(--color-black-800);
  cursor: pointer;
}

.month-calendar__day:hover {
  background: var(--color-neutral-200);
}

.month-calendar__day--logged::after {
  position: absolute;
  bottom: 5px;
  width: 4px;
  height: 4px;
  border-radius: 2px;
  background: var(--color-primary-main);
  content: '';
}

.month-calendar__day--today {
  box-shadow: inset 0 0 0 1px var(--color-primary-main);
  color: var(--color-primary-main);
  font-weight: var(--font-weight-medium);
}

.month-calendar__day--selected,
.month-calendar__day--selected:hover {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.month-calendar__day--selected::after {
  background: var(--color-white);
}

.month-calendar__nav:focus-visible,
.month-calendar__day:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
