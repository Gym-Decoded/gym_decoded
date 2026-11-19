<script setup lang="ts">
withDefaults(
  defineProps<{
    count?: number
    /** Screen-reader text read after the count, e.g. "nové žádosti". */
    label?: string
  }>(),
  { count: 2, label: undefined },
)
</script>

<template>
  <span class="community-notification-badge text-body-xs-semibold">
    {{ count }}<span v-if="label" class="visually-hidden">&nbsp;{{ label }}</span>
  </span>
</template>

<style scoped>
.community-notification-badge {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--color-state-danger-strong);
  color: var(--color-white);
  white-space: nowrap;
}
</style>
