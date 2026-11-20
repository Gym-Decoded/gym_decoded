<script setup lang="ts">
import foodSelectedCheckUrl from '../../assets/logging/food-selected-check.svg'

withDefaults(
  defineProps<{
    foodName?: string
    portionAndEnergy?: string
  }>(),
  {
    foodName: 'Řecký jogurt',
    portionAndEnergy: '150 g · 146 kcal',
  },
)

const selected = defineModel<boolean>('selected', { default: false })
</script>

<template>
  <button
    type="button"
    class="food-selector-row"
    :class="{ 'food-selector-row--selected': selected }"
    :aria-pressed="selected"
    @click="selected = !selected"
  >
    <span class="food-selector-row__details">
      <span class="food-selector-row__name text-body-sm-semibold">{{ foodName }}</span>
      <span class="food-selector-row__meta text-body-xs">{{ portionAndEnergy }}</span>
    </span>
    <span v-if="selected" class="food-selector-row__check" aria-hidden="true">
      <img :src="foodSelectedCheckUrl" width="16" height="16" alt="" />
    </span>
    <span v-else class="food-selector-row__add" aria-hidden="true">＋</span>
  </button>
</template>

<style scoped>
.food-selector-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.food-selector-row:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.food-selector-row--selected {
  background: var(--color-neutral-200);
}

.food-selector-row__details {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  gap: var(--space-md);
  min-width: 0;
}

.food-selector-row__name {
  color: var(--color-black-800);
}

.food-selector-row__meta {
  color: var(--color-neutral-muted);
}

.food-selector-row__add {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-lg);
  background: var(--color-neutral-200);
  color: var(--color-primary-800);
  font: 700 var(--font-size-body-sm) / var(--line-height-base) var(--font-family-base);
}

.food-selector-row__check {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background: var(--color-primary-main);
  color: var(--color-white);
}
</style>
