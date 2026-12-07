<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'

withDefaults(
  defineProps<{
    label?: string
    unit?: string
    step?: number
    min?: number
  }>(),
  {
    label: 'Použitá váha',
    unit: 'kg',
    step: 0.5,
    min: 0,
  },
)

/** Load in `unit`; `null` when the field is empty. */
const model = defineModel<number | null>({ default: 20 })

const id = useId()
const inputEl = useTemplateRef<HTMLInputElement>('input')

const inputValue = computed<number | string>({
  get: () => model.value ?? '',
  set: (value) => {
    model.value = typeof value === 'number' && Number.isFinite(value) ? value : null
  },
})
</script>

<template>
  <div class="exercise-load-input">
    <label :for="`${id}-input`" class="exercise-load-input__label text-body-sm-semibold">{{ label }}</label>
    <div class="exercise-load-input__field" @click="inputEl?.focus()">
      <input
        :id="`${id}-input`"
        ref="input"
        v-model.number="inputValue"
        name="load"
        autocomplete="off"
        class="exercise-load-input__control text-body-lg-semibold"
        type="number"
        inputmode="decimal"
        :step="step"
        :min="min"
        :aria-describedby="`${id}-unit`"
      />
      <span :id="`${id}-unit`" class="exercise-load-input__unit text-body-sm">{{ unit }}</span>
    </div>
  </div>
</template>

<style scoped>
.exercise-load-input {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  width: 100%;
}

.exercise-load-input__label {
  color: var(--color-black-800);
}

.exercise-load-input__field {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-height: 44px;
  padding: 9px 12px;
  border: 1px solid var(--color-primary-main);
  border-radius: var(--radius-md);
  background: var(--color-white);
  cursor: text;
}

.exercise-load-input__field:focus-within {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.exercise-load-input__control {
  flex: 1 1 0;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-black-800);
  appearance: textfield;
}

.exercise-load-input__control:focus {
  outline: none;
}

.exercise-load-input__control::-webkit-inner-spin-button,
.exercise-load-input__control::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.exercise-load-input__unit {
  flex-shrink: 0;
  color: var(--color-neutral-muted);
}
</style>
