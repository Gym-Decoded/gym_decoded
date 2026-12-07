<script setup lang="ts">
import checkUrl from '../../assets/onboarding/checkbox-check.svg'

const checked = defineModel<boolean>({ default: false })

withDefaults(
  defineProps<{
    /** Checkbox for multi-select questions, radio for single choice. */
    kind?: 'checkbox' | 'radio'
    label: string
    description?: string
    showDescription?: boolean
    /** Native input name – share it between radios of one question to get arrow-key navigation. */
    name?: string
    value?: string
    disabled?: boolean
  }>(),
  {
    kind: 'checkbox',
    description: undefined,
    showDescription: false,
    name: undefined,
    value: undefined,
    disabled: false,
  },
)

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  checked.value = input.checked
}
</script>

<template>
  <label
    class="onboarding-option"
    :class="[`onboarding-option--${kind}`, { 'onboarding-option--checked': checked, 'onboarding-option--disabled': disabled }]"
  >
    <span class="onboarding-option__text">
      <span class="onboarding-option__label text-body-sm-semibold">{{ label }}</span>
      <span v-if="showDescription" class="onboarding-option__description text-body-xs">{{ description }}</span>
    </span>
    <input
      class="onboarding-option__input"
      :type="kind"
      :name="name"
      :value="value"
      :checked="checked"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="onboarding-option__indicator" aria-hidden="true">
      <span class="onboarding-option__control">
        <img v-if="kind === 'checkbox' && checked" class="onboarding-option__check" :src="checkUrl" alt="" />
      </span>
    </span>
  </label>
</template>

<style scoped>
.onboarding-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 60px;
  padding: 12px var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  box-shadow: inset 0 0 0 1.5px transparent;
  cursor: pointer;
}

.onboarding-option:not(.onboarding-option--disabled):hover {
  background: var(--color-white);
}

.onboarding-option:not(.onboarding-option--disabled):active {
  transform: scale(0.985);
}

.onboarding-option--checked,
.onboarding-option--checked:not(.onboarding-option--disabled):hover {
  background: color-mix(in srgb, var(--color-primary-100) 32%, var(--color-white));
  box-shadow: inset 0 0 0 1.5px var(--color-primary-400);
}

.onboarding-option--checked .onboarding-option__label {
  color: var(--color-primary-900);
}

.onboarding-option--disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.onboarding-option:has(.onboarding-option__input:focus-visible) {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.onboarding-option__text {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  gap: var(--space-sm);
  min-width: 0;
  overflow-wrap: break-word;
}

.onboarding-option__label {
  color: var(--color-black-800);
}

.onboarding-option__description {
  color: var(--color-neutral-muted);
}

/* Visually hidden but still focusable and announced as checkbox/radio. */
.onboarding-option__input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
}

.onboarding-option__indicator {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}

.onboarding-option__control {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 1.5px solid var(--color-neutral-muted);
  border-radius: 5px;
}

.onboarding-option--radio .onboarding-option__control {
  border-color: transparent;
  border-radius: 50%;
}

.onboarding-option--radio .onboarding-option__indicator {
  background: url('../../assets/onboarding/radio.svg') center no-repeat;
}

.onboarding-option--checkbox.onboarding-option--checked .onboarding-option__control {
  border-color: var(--color-primary-main);
  background: var(--color-primary-main);
}

.onboarding-option--radio.onboarding-option--checked .onboarding-option__control::after {
  content: '';
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--color-primary-main);
}

.onboarding-option__check {
  display: block;
  flex-shrink: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .onboarding-option {
    transition: background-color 160ms ease, box-shadow 160ms ease, transform 120ms ease;
  }

  .onboarding-option__control {
    transition: background-color 160ms ease, border-color 160ms ease;
  }

  .onboarding-option__check,
  .onboarding-option--radio.onboarding-option--checked .onboarding-option__control::after {
    animation: onboarding-option-pop 260ms cubic-bezier(.34, 1.56, .64, 1);
  }
}

@keyframes onboarding-option-pop {
  from {
    transform: scale(0.4);
  }
}
</style>
