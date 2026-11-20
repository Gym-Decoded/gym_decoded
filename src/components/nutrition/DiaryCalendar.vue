<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import HomeLoginDay from '../home/HomeLoginDay.vue'
import type { DiaryDay } from './types'

defineProps<{ label: string; days: readonly DiaryDay[]; expanded?: boolean }>()
const selected = defineModel<string>({ required: true })
defineEmits<{ open: [] }>()
</script>

<template>
  <div class="diary-calendar">
    <button
      type="button"
      class="diary-calendar__title text-heading-md-m"
      :aria-expanded="expanded"
      @click="$emit('open')"
    >
      {{ label }}
      <AppIcon class="diary-calendar__arrow" name="arrow-sm" />
    </button>
    <div class="diary-calendar__week" role="group" aria-label="Dny v týdnu">
      <button
        v-for="day in days"
        :key="day.date"
        type="button"
        class="diary-calendar__day"
        :aria-label="`${day.label}, ${day.dateLabel}, ${day.logged ? 'zapsáno' : 'bez záznamu'}`"
        :aria-pressed="selected === day.date"
        @click="selected = day.date"
      >
        <HomeLoginDay :label="day.label" :today="selected === day.date" :logged-in="day.logged" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.diary-calendar {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding-inline: var(--space-lg);
}

.diary-calendar__week {
  display: flex;
  justify-content: space-between;
}

.diary-calendar__title,
.diary-calendar__day {
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}

.diary-calendar__title {
  display: inline-flex;
  align-self: start;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  color: var(--color-primary-900);
}

.diary-calendar__arrow {
  color: var(--color-black-900);
}

.diary-calendar__day:focus-visible,
.diary-calendar__title:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
