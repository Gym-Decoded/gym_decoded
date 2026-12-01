<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(
  defineProps<{
    /** Human readable date of the shown day. */
    label?: string
    prevLabel?: string
    nextLabel?: string
  }>(),
  {
    label: 'Dnes, 26.10.',
    prevLabel: 'Předchozí den',
    nextLabel: 'Následující den',
  },
)

defineEmits<{ prev: []; next: [] }>()
</script>

<template>
  <nav class="day-navigator" aria-label="Výběr dne">
    <button type="button" class="day-navigator__button" :aria-label="prevLabel" @click="$emit('prev')">
      <AppIcon name="arrow-sm" class="day-navigator__arrow day-navigator__arrow--prev" />
    </button>
    <p class="day-navigator__date text-body-sm-semibold" aria-live="polite">
      <AppIcon name="calendar-inactive" :width="13" class="day-navigator__calendar" />
      <span :key="label" class="day-navigator__label">{{ label }}</span>
    </p>
    <button type="button" class="day-navigator__button" :aria-label="nextLabel" @click="$emit('next')">
      <AppIcon name="arrow-sm" class="day-navigator__arrow day-navigator__arrow--next" />
    </button>
  </nav>
</template>

<style scoped>
.day-navigator {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: var(--space-lg);
  color: var(--color-black-900);
}

/* 32px hit area that only occupies the 8×14 px icon slot in the layout. */
.day-navigator__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: -9px -12px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.day-navigator__button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.day-navigator__arrow--prev {
  transform: rotate(90deg);
}

.day-navigator__arrow--next {
  transform: rotate(-90deg);
}

.day-navigator__date {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  white-space: nowrap;
}

@media (prefers-reduced-motion: no-preference) {
  .day-navigator__label {
    animation: day-label-enter 160ms ease-out;
  }

  @keyframes day-label-enter {
    from {
      opacity: 0.5;
      translate: 0 2px;
    }
  }
}
</style>
