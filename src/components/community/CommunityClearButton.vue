<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Smazat dotaz' })

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="community-clear-button" :aria-label="label" @click="emit('click', $event)">
    <AppIcon name="close-20" />
  </button>
</template>

<style scoped>
.community-clear-button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-primary-900);
  cursor: pointer;
}

.community-clear-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
