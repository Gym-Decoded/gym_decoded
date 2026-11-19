<script setup lang="ts">
withDefaults(defineProps<{ label?: string }>(), { label: 'Moje sdílení' })

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="community-my-sharing-button text-body-sm-semibold" @click="emit('click', $event)">
    {{ label }}
  </button>
</template>

<style scoped>
.community-my-sharing-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-width: 112px;
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: 12px;
  background: var(--color-white);
  color: var(--color-primary-900);
  white-space: nowrap;
  cursor: pointer;
}

.community-my-sharing-button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
