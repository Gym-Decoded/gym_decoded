<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(
  defineProps<{
    /** Accessible name – the button only shows an arrow. */
    label?: string
  }>(),
  { label: 'Zpět' },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="shop-back-button" :aria-label="label" @click="$emit('click', $event)">
    <AppIcon name="chevron-left-20" />
  </button>
</template>

<style scoped>
.shop-back-button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: var(--color-neutral-100);
  color: var(--color-black-800);
  cursor: pointer;
}

.shop-back-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
