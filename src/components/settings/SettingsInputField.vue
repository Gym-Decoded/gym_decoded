<script setup lang="ts">
import { useId } from 'vue'

const value = defineModel<string>({ default: '' })

withDefaults(
  defineProps<{
    label?: string
    type?: 'text' | 'email' | 'tel' | 'number' | 'password'
    placeholder?: string
    autocomplete?: string
    disabled?: boolean
  }>(),
  {
    label: 'E-mail',
    type: 'text',
    placeholder: undefined,
    autocomplete: undefined,
    disabled: false,
  },
)

const inputId = useId()
</script>

<template>
  <div class="settings-input-field">
    <label class="settings-input-field__label text-body-sm-semibold" :for="inputId">{{ label }}</label>
    <input
      :id="inputId"
      v-model="value"
      class="settings-input-field__input text-body-md"
      :type="type"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      :disabled="disabled"
    />
  </div>
</template>

<style scoped>
.settings-input-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
}

.settings-input-field__label {
  color: var(--color-neutral-900);
}

.settings-input-field__input {
  width: 100%;
  height: 48px;
  padding: 0 var(--space-lg);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-primary-900);
}

.settings-input-field__input::placeholder {
  color: var(--color-neutral-muted);
}

.settings-input-field__input:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.settings-input-field__input:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
