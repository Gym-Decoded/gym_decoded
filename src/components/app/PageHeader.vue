<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import AppIcon from '../base/AppIcon.vue'

defineProps<{ title: string; back?: RouteLocationRaw; backLabel?: string }>()
</script>

<template>
  <header class="page-header">
    <RouterLink v-if="back" :to="back" class="page-header__back text-body-sm" :aria-label="backLabel ?? 'Zpět'">
      <AppIcon name="chevron-left-20" />
      {{ backLabel ?? 'Zpět' }}
    </RouterLink>
    <div class="page-header__row">
      <div class="page-header__heading">
        <slot name="leading" />
        <h1 class="page-header__title text-heading-sm-m">{{ title }}</h1>
      </div>
      <div v-if="$slots.actions" class="page-header__actions"><slot name="actions" /></div>
    </div>
    <slot />
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin-bottom: var(--space-lg);
}

.page-header__back {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  gap: var(--space-xs);
  color: var(--color-primary-main);
  text-decoration: none;
}

.page-header__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  flex-wrap: wrap;
}

.page-header__title {
  color: var(--color-black-800);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.page-header__heading {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}

.page-header__actions {
  display: flex;
  gap: var(--space-md);
}
</style>
