<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'

withDefaults(
  defineProps<{
    label?: string
    variant?: 'primary' | 'secondary' | 'text' | 'inverse'
    /** Provider icon shown before the label in the secondary variant. */
    providerIcon?: IconName | null
    type?: 'button' | 'submit'
    disabled?: boolean
    busy?: boolean
    /** Renders the button as a navigation link. */
    to?: RouteLocationRaw
  }>(),
  {
    label: 'Pokračovat',
    variant: 'primary',
    providerIcon: 'google',
    type: 'button',
    disabled: false,
    busy: false,
    to: undefined,
  },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <RouterLink v-if="to && !disabled" :to="to" class="auth-button text-body-md-semibold" :class="`auth-button--${variant}`">
    <span v-if="variant === 'secondary' && (providerIcon || $slots.icon)" class="auth-button__icon">
      <slot name="icon">
        <AppIcon v-if="providerIcon" :name="providerIcon" />
      </slot>
    </span>
    <span class="auth-button__label">{{ label }}</span>
  </RouterLink>
  <button
    v-else
    :type="type"
    class="auth-button text-body-md-semibold"
    :class="`auth-button--${variant}`"
    :disabled="disabled || busy"
    :aria-busy="busy || undefined"
    @click="$emit('click', $event)"
  >
    <span v-if="variant === 'secondary' && (providerIcon || $slots.icon)" class="auth-button__icon">
      <slot name="icon">
        <AppIcon v-if="providerIcon" :name="providerIcon" />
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
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
  text-decoration: none;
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

.auth-button--inverse {
  background: var(--color-white);
  color: var(--color-primary-main);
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
