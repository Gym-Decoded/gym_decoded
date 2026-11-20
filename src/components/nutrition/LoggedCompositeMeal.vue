<script setup lang="ts">
defineProps<{ name: string; kcal: number }>()
defineEmits<{ open: [] }>()
</script>

<template>
  <button type="button" class="logged-composite-meal" @click="$emit('open')">
    <span class="logged-composite-meal__description">
      <span class="text-body-sm-semibold">{{ name }}</span>
      <span class="text-body-xs">Složené jídlo</span>
    </span>
    <span class="logged-composite-meal__energy">
      <span class="text-body-sm-semibold">{{ kcal }}</span>
      <span class="text-body-xs">kcal</span>
    </span>
  </button>
</template>

<style scoped>
.logged-composite-meal {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-md) var(--space-lg);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  color: var(--color-black-800);
  text-align: left;
  cursor: pointer;
}

.logged-composite-meal__description,
.logged-composite-meal__energy {
  display: flex;
  gap: var(--space-sm);
}

.logged-composite-meal__description {
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}

.logged-composite-meal__energy {
  align-items: baseline;
  flex-shrink: 0;
}

.logged-composite-meal .text-body-xs {
  color: var(--color-neutral-strong);
}

.logged-composite-meal:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
