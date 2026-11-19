<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
  }>(),
  { label: 'Zapsat' },
)

defineEmits<{ log: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="diary-quick-log text-body-sm-semibold" @click="$emit('log', $event)">
    <span><span aria-hidden="true">+</span> {{ label }}</span>
  </button>
</template>

<style scoped>
.diary-quick-log {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-width: 108px;
  height: 44px;
  padding: 0 var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-primary-100);
  color: var(--color-primary-800);
  white-space: nowrap;
  cursor: pointer;
}

.diary-quick-log:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
