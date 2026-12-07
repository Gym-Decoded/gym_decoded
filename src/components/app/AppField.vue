<script setup lang="ts">
import { useId } from 'vue'

const model = defineModel<string>({ default: '' })

withDefaults(
  defineProps<{
    label: string
    type?: 'text' | 'email' | 'password' | 'tel' | 'search' | 'date' | 'time' | 'number' | 'url'
    inputmode?: 'text' | 'decimal' | 'numeric' | 'email' | 'tel' | 'search' | 'url'
    autocomplete?: string
    placeholder?: string
    hint?: string
    error?: string | null
    required?: boolean
    disabled?: boolean
    maxlength?: number
    suffix?: string
    multiline?: boolean
    appearance?: 'default' | 'filled' | 'onboarding'
    selectOptions?: readonly { value: string; label: string }[]
    /** Keeps the label for assistive technology only. */
    hideLabel?: boolean
  }>(),
  { type: 'text', appearance: 'default' },
)

const id = useId()
</script>

<template>
  <div class="app-field" :class="[`app-field--${appearance}`, { 'app-field--error': error }]">
    <label
      :for="id"
      class="app-field__label"
      :class="[appearance === 'default' ? 'text-body-sm-semibold' : 'text-body-xs-semibold', { 'visually-hidden': hideLabel }]"
    >
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <div class="app-field__control">
      <textarea
        v-if="multiline"
        :id="id"
        v-model="model"
        class="app-field__input text-body-md"
        rows="3"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        :maxlength="maxlength"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error || hint ? `${id}-msg` : undefined"
      />
      <select
        v-else-if="selectOptions"
        :id="id"
        v-model="model"
        class="app-field__input text-body-md"
        :autocomplete="autocomplete"
        :required="required"
        :disabled="disabled"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error || hint ? `${id}-msg` : undefined"
      >
        <option v-for="option in selectOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <input
        v-else
        :id="id"
        v-model="model"
        class="app-field__input"
        :class="appearance === 'filled' ? 'text-body-sm' : 'text-body-md'"
        :type="type"
        :inputmode="inputmode"
        :autocomplete="autocomplete"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        :maxlength="maxlength"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error || hint ? `${id}-msg` : undefined"
      />
      <span v-if="suffix" class="app-field__suffix text-body-sm" aria-hidden="true">{{ suffix }}</span>
    </div>
    <p v-if="error" :id="`${id}-msg`" class="app-field__error text-body-xs" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-msg`" class="app-field__hint text-body-xs">{{ hint }}</p>
  </div>
</template>

<style scoped>
.app-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  width: 100%;
}

.app-field__label {
  color: var(--color-black-800);
}

.app-field__control {
  position: relative;
  display: flex;
  align-items: center;
}

.app-field__input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--color-neutral-main);
  border-radius: var(--radius-md);
  background: var(--color-white);
}

.app-field__input:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 1px;
}

.app-field--error .app-field__input {
  border-color: var(--color-state-danger-strong);
}

.app-field--filled,
.app-field--onboarding {
  gap: var(--space-md);
}

.app-field--filled .app-field__label,
.app-field--onboarding .app-field__label {
  color: var(--color-primary-900);
}

.app-field--filled .app-field__input,
.app-field--onboarding .app-field__input {
  height: 48px;
  padding: 0 16px;
  border-color: transparent;
  border-radius: 12px;
  background: var(--color-neutral-100);
  color: var(--color-black-800);
}

.app-field--onboarding .app-field__input {
  height: 52px;
  border: 0;
  appearance: none;
}

.app-field--onboarding.app-field--error .app-field__input {
  box-shadow: inset 0 0 0 1px var(--color-state-danger-strong);
}

.app-field--onboarding .app-field__input::placeholder {
  color: var(--color-neutral-muted);
  opacity: 1;
}

.app-field--onboarding .app-field__input:not(:disabled):hover {
  background-color: var(--color-white);
}

.app-field--onboarding .app-field__input:focus-visible {
  outline: 4px solid rgb(37 130 254 / 18%);
  outline-offset: 0;
  background-color: var(--color-white);
  box-shadow: inset 0 0 0 1.5px var(--color-primary-400);
}

.app-field--onboarding.app-field--error .app-field__input:focus-visible {
  outline-color: rgb(191 32 46 / 15%);
  box-shadow: inset 0 0 0 1.5px var(--color-state-danger-strong);
}

.app-field--onboarding .app-field__input:disabled {
  color: var(--color-neutral-muted);
}

.app-field--onboarding select.app-field__input {
  padding-right: 44px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' fill='none' stroke='%23768198' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 8 5 5 5-5'/%3E%3C/svg%3E");
  background-position: right 16px center;
  background-repeat: no-repeat;
  cursor: pointer;
}

.app-field--onboarding .app-field__hint {
  color: var(--color-neutral-muted);
}

.app-field--filled .app-field__input::placeholder {
  color: var(--color-neutral-muted);
  opacity: 1;
}

.app-field--filled .app-field__input:hover {
  background: var(--color-white);
}

.app-field--filled .app-field__input:focus-visible {
  outline: 0;
  border-color: var(--color-primary-400);
  background: var(--color-white);
  box-shadow: 0 0 0 4px rgb(37 130 254 / 18%);
}

.app-field--filled.app-field--error .app-field__input {
  border-color: var(--color-state-danger-strong);
}

@media (prefers-reduced-motion: no-preference) {
  .app-field--filled .app-field__input,
  .app-field--onboarding .app-field__input {
    transition: background-color 160ms ease, border-color 160ms ease, box-shadow 200ms ease;
  }
}

.app-field__suffix {
  position: absolute;
  right: 12px;
  color: var(--color-neutral-strong);
  pointer-events: none;
}

.app-field__error {
  color: var(--color-state-danger-strong);
}

.app-field__hint {
  color: var(--color-neutral-strong);
}
</style>
