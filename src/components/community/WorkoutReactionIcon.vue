<script setup lang="ts">
defineProps<{ filled?: boolean }>()

const arm = 'M20.8 20.3c-3.1 1.9-6.9 2.4-10.4 1.6-2-.5-3.5-1.3-5.3-1.6-2.2-.4-3.6-1.2-3-3.3 1.2-3.9 4.1-9 6.8-12.8 1.1-1.6 2.2-2 3.8-2.2l2.2-.3c1-.1 1.8.5 2 1.5l.3 1.6c.2.9-.5 1.6-1.4 1.4l-3-.7-1.4 5.3'
const biceps = 'c2.8-4.5 6-4.8 9.2-2.2 1.3-1 2.7-1.5 3.7-1.5'
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    stroke-width="1.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-if="filled" :d="`${arm} L9 15.4 ${biceps}c.5 2.9.4 5.8-1.1 8.6Z`" fill="currentColor" stroke="none" />
    <path :d="arm" />
    <path :d="`M9 15.4${biceps}`" />
    <path d="M13.2 18.7c2.1.8 4.5.4 6-1.2" :stroke="filled ? 'var(--color-surface)' : 'currentColor'" />
  </svg>
</template>
