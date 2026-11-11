<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import AppIcon from '../base/AppIcon.vue'

withDefaults(
  defineProps<{
    label?: string
    unit?: string
    /** Accessible name of the button that opens the presets / custom value picker. */
    pickerLabel?: string
  }>(),
  {
    label: 'Provedená opakování',
    unit: 'opak.',
    pickerLabel: 'Vybrat počet opakování',
  },
)

/** Reps actually performed; `null` until the exercise has been done. */
const model = defineModel<number | null>({ default: null })

defineEmits<{ openPicker: [] }>()

const id = useId()
const inputEl = useTemplateRef<HTMLInputElement>('input')

const inputValue = computed<number | string>({
  get: () => model.value ?? '',
  set: (value) => {
    model.value = typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : null
  },
})
</script>

<template>
  <div class="actual-exercise-reps-input">
    <label :for="`${id}-input`" class="actual-exercise-reps-input__label text-body-sm-semibold">{{ label }}</label>
    <div class="actual-exercise-reps-input__field" @click.self="inputEl?.focus()">
      <input
        :id="`${id}-input`"
        ref="input"
        v-model.number="inputValue"
        class="actual-exercise-reps-input__control text-body-lg-semibold"
        type="number"
        inputmode="numeric"
        min="0"
        step="1"
        placeholder="—"
        :aria-describedby="`${id}-unit`"
      />
      <span :id="`${id}-unit`" class="actual-exercise-reps-input__unit text-body-sm" @click="inputEl?.focus()">
        {{ unit }}
      </span>
      <button
        type="button"
        class="actual-exercise-reps-input__picker"
        :aria-label="pickerLabel"
        aria-haspopup="dialog"
        @click="$emit('openPicker')"
      >
        <AppIcon name="arrow-sm" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.actual-exercise-reps-input {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
}

.actual-exercise-reps-input__label {
  color: var(--color-black-800);
}

.actual-exercise-reps-input__field {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: 12px;
  border: 1px solid var(--color-primary-main);
  border-radius: var(--radius-md);
  background: var(--color-white);
  cursor: text;
}

.actual-exercise-reps-input__field:has(.actual-exercise-reps-input__control:focus-visible) {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.actual-exercise-reps-input__control {
  flex: 1 1 0;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-black-800);
  appearance: textfield;
}

.actual-exercise-reps-input__control::placeholder {
  color: var(--color-black-800);
  opacity: 1;
}

.actual-exercise-reps-input__control:focus {
  outline: none;
}

.actual-exercise-reps-input__control::-webkit-inner-spin-button,
.actual-exercise-reps-input__control::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.actual-exercise-reps-input__unit {
  flex-shrink: 0;
  color: var(--color-neutral-muted);
}

.actual-exercise-reps-input__picker {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-black-900);
  cursor: pointer;
}

/* Enlarges the touch target around the 14×8 chevron without affecting layout. */
.actual-exercise-reps-input__picker::before {
  position: absolute;
  inset: -12px;
  content: '';
}

.actual-exercise-reps-input__picker:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
