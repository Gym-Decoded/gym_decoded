<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import calendarUrl from '../../assets/logging/calendar-outline.svg'

withDefaults(
  defineProps<{
    label?: string
    prevLabel?: string
    nextLabel?: string
  }>(),
  {
    label: 'Dnes, 7. 11.',
    prevLabel: 'Předchozí den',
    nextLabel: 'Další den',
  },
)

defineEmits<{
  prev: []
  next: []
  /** Clicking the date resets the picker back to today. */
  today: []
}>()
</script>

<template>
  <div class="logging-day-picker">
    <div class="logging-day-picker__row">
      <button
        type="button"
        class="logging-day-picker__arrow logging-day-picker__arrow--prev"
        :aria-label="prevLabel"
        @click="$emit('prev')"
      >
        <AppIcon name="arrow-sm" />
      </button>
      <button type="button" class="logging-day-picker__date" @click="$emit('today')">
        <img class="logging-day-picker__calendar" :src="calendarUrl" alt="" width="13" height="14" />
        <span class="logging-day-picker__label text-body-sm-semibold">{{ label }}</span>
      </button>
      <button
        type="button"
        class="logging-day-picker__arrow logging-day-picker__arrow--next"
        :aria-label="nextLabel"
        @click="$emit('next')"
      >
        <AppIcon name="arrow-sm" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.logging-day-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
}

.logging-day-picker__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-lg);
  color: var(--color-black-900);
}

.logging-day-picker__arrow,
.logging-day-picker__date {
  display: flex;
  align-items: center;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

/* Enlarges the hit area without moving the 8x14 arrow glyph. */
.logging-day-picker__arrow {
  justify-content: center;
  width: 24px;
  height: 30px;
  margin: -8px;
  padding: 0;
  border-radius: var(--radius-md);
}

.logging-day-picker__arrow--prev :deep(.app-icon) {
  transform: rotate(90deg);
}

.logging-day-picker__arrow--next :deep(.app-icon) {
  transform: rotate(-90deg);
}

.logging-day-picker__date {
  justify-content: center;
  gap: var(--space-sm);
  padding: 0;
  border-radius: var(--radius-sm);
}

.logging-day-picker__calendar {
  display: block;
  flex-shrink: 0;
}

.logging-day-picker__label {
  white-space: nowrap;
}

.logging-day-picker__arrow:focus-visible,
.logging-day-picker__date:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
