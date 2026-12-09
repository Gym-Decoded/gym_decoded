<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { MEAL_LABELS, MEALS, type MealType } from '../../lib/nutrition'

const props = withDefaults(
  defineProps<{
    label?: string
    /** Hint shown while no meal is selected. */
    emptyHint?: string
    /** Hint shown once a meal is selected. */
    selectedHint?: string
  }>(),
  {
    label: 'Část dne *',
    emptyHint: 'Nejdřív vyber část dne.',
    selectedHint: 'Část dne je vybraná.',
  },
)

const model = defineModel<MealType | null>({ default: null })
const choices = useTemplateRef('choices')

const labelId = useId()
const hintId = useId()
const hint = computed(() => (model.value ? props.selectedHint : props.emptyHint))

defineExpose({ focus: () => choices.value?.querySelector('button')?.focus() })
</script>

<template>
  <div class="logging-meal-picker">
    <p :id="labelId" class="logging-meal-picker__label text-body-sm-semibold">{{ label }}</p>
    <div ref="choices" class="logging-meal-picker__choices" role="group" :aria-labelledby="labelId" :aria-describedby="hintId">
      <button
        v-for="meal in MEALS"
        :key="meal"
        type="button"
        class="logging-meal-picker__choice text-body-xs-semibold"
        :class="{ 'logging-meal-picker__choice--selected': model === meal }"
        :aria-pressed="model === meal"
        @click="model = meal"
      >
        {{ MEAL_LABELS[meal] }}
      </button>
    </div>
    <p :id="hintId" class="logging-meal-picker__hint text-body-xs" aria-live="polite">{{ hint }}</p>
  </div>
</template>

<style scoped>
.logging-meal-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
}

.logging-meal-picker__label {
  color: var(--color-black-800);
}

.logging-meal-picker__choices {
  display: flex;
  gap: var(--space-md);
}

.logging-meal-picker__choice {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  padding: 10px 0;
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-neutral-900);
  white-space: nowrap;
  cursor: pointer;
}

.logging-meal-picker__choice--selected {
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}

.logging-meal-picker__hint {
  color: var(--color-neutral-muted);
}
</style>
