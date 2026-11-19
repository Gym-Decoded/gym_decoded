<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Přidat' })

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="community-add-button text-body-sm-semibold" @click="emit('click', $event)">
    <AppIcon name="plus-16" />
    {{ label }}
  </button>
</template>

<style scoped>
.community-add-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 88px;
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-primary-main);
  color: var(--color-white);
  white-space: nowrap;
  cursor: pointer;
}

.community-add-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
