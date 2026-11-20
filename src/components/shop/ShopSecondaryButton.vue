<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
    type?: 'button' | 'submit'
    disabled?: boolean
    compact?: boolean
  }>(),
  { label: 'Pokračovat', type: 'button', disabled: false },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button
    :type="type"
    class="shop-secondary-button text-body-md-semibold"
    :class="{ 'shop-secondary-button--compact': compact }"
    :disabled="disabled"
    @click="$emit('click', $event)"
  >
    {{ label }}
  </button>
</template>

<style scoped>
.shop-secondary-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 48px;
  padding: 0 12px;
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  color: var(--color-primary-700);
  white-space: nowrap;
  cursor: pointer;
}

.shop-secondary-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.shop-secondary-button--compact {
  height: 44px;
}

.shop-secondary-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
