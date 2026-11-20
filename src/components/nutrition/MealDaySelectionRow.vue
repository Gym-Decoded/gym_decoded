<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

defineProps<{ label: string; value?: string; expanded?: boolean }>()
defineEmits<{ select: [] }>()
</script>

<template>
  <button
    type="button"
    class="meal-day-selection"
    :aria-expanded="expanded"
    @click="$emit('select')"
  >
    <span class="meal-day-selection__label text-body-sm-semibold">{{ label }}</span>
    <span v-if="value !== undefined" class="meal-day-selection__value text-body-sm">{{ value }}</span>
    <AppIcon
      name="chevron-left-20"
      :width="16"
      class="meal-day-selection__arrow"
      :class="{ 'meal-day-selection__arrow--down': value !== undefined }"
    />
  </button>
</template>

<style scoped>
.meal-day-selection {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  width: 100%;
  min-height: 48px;
  padding: 0 var(--space-lg);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  color: var(--color-black-800);
  text-align: left;
  cursor: pointer;
}

.meal-day-selection__value {
  flex: 1;
  color: var(--color-neutral-strong);
  text-align: right;
}

.meal-day-selection__arrow {
  transform: rotate(180deg);
}

.meal-day-selection__arrow--down {
  transform: rotate(-90deg);
}

.meal-day-selection:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
