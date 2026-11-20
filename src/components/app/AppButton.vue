<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'danger' | 'text'
    type?: 'button' | 'submit'
    disabled?: boolean
    busy?: boolean
    block?: boolean
    to?: string
  }>(),
  { variant: 'primary', type: 'button' },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <RouterLink
    v-if="to && !disabled"
    :to="to"
    class="app-button text-body-sm-semibold"
    :class="[`app-button--${variant}`, { 'app-button--block': block }]"
  >
    <slot />
  </RouterLink>
  <button
    v-else
    :type="type"
    class="app-button text-body-sm-semibold"
    :class="[`app-button--${variant}`, { 'app-button--block': block }]"
    :disabled="disabled || busy"
    :aria-busy="busy || undefined"
    @click="$emit('click', $event)"
  >
    <span v-if="busy" class="app-button__spinner" aria-hidden="true" />
    <slot />
  </button>
</template>

<style scoped>
.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-md);
  min-height: 44px;
  padding: 10px var(--space-lg);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
}

.app-button--block {
  display: flex;
  width: 100%;
}

.app-button--primary {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.app-button--primary:hover:not(:disabled) {
  background: var(--color-primary-700);
}

.app-button--secondary {
  background: var(--color-white);
  border-color: var(--color-neutral-main);
  color: var(--color-black-800);
}

.app-button--danger {
  background: var(--color-state-danger-strong);
  color: var(--color-white);
}

.app-button--text {
  min-height: 44px;
  padding: 8px;
  background: transparent;
  color: var(--color-primary-main);
}

.app-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.app-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.app-button__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: app-button-spin 0.8s linear infinite;
}

@keyframes app-button-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-button__spinner {
    animation-duration: 2.4s;
  }
}
</style>
