<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Zpět' })

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="community-back-button" :aria-label="label" @click="emit('click', $event)">
    <AppIcon name="chevron-left-20" />
  </button>
</template>

<style scoped>
.community-back-button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-white);
  color: var(--color-black-800);
  cursor: pointer;
}

.community-back-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
