<script setup lang="ts">
withDefaults(defineProps<{ status?: string }>(), { status: 'Žádost čeká na přijetí' })
</script>

<template>
  <p class="community-request-status text-body-sm-semibold" role="status">{{ status }}</p>
</template>

<style scoped>
.community-request-status {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 48px;
  padding: 0 var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-primary-100);
  color: var(--color-primary-900);
  white-space: nowrap;
}
</style>
