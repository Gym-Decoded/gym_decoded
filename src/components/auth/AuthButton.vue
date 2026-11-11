<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'

withDefaults(
  defineProps<{
    label?: string
    variant?: 'primary' | 'secondary' | 'text'
    /** Provider icon shown before the label in the secondary variant. */
    providerIcon?: IconName
    type?: 'button' | 'submit'
    disabled?: boolean
  }>(),
  {
    label: 'Pokračovat',
    variant: 'primary',
    providerIcon: 'google',
    type: 'button',
    disabled: false,
  },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button
    :type="type"
    class="auth-button text-body-md-semibold"
    :class="`auth-button--${variant}`"
    :disabled="disabled"
    @click="$emit('click', $event)"
  >
    <span v-if="variant === 'secondary'" class="auth-button__icon">
      <slot name="icon">
        <AppIcon :name="providerIcon" />
      </slot>
    </span>
    <span class="auth-button__label">{{ label }}</span>
  </button>
</template>

<style scoped>
.auth-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 48px;
  padding: 0 var(--space-lg);
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
  cursor: pointer;
  white-space: nowrap;
}

.auth-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.auth-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.auth-button--primary {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.auth-button--secondary {
  gap: 12px;
  background: var(--color-neutral-100);
  color: var(--color-primary-900);
}

.auth-button--text {
  color: var(--color-primary-900);
}

.auth-button__icon {
  display: inline-flex;
  color: var(--color-black-900);
}
</style>
