<script setup lang="ts">
defineProps<{ summary: string }>()
</script>

<template>
  <p class="workout-overview-metadata text-body-xs-semibold">{{ summary }}</p>
</template>

<style scoped>
.workout-overview-metadata {
  color: var(--color-neutral-strong);
  text-transform: uppercase;
  white-space: pre-wrap;
}
</style>
