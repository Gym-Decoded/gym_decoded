<script setup lang="ts">
import AppButton from './AppButton.vue'
import { STATUS_URL } from '../../lib/config'

withDefaults(
  defineProps<{
    loading?: boolean
    error?: string | null
    empty?: boolean
    emptyTitle?: string
    emptyText?: string
    loadingText?: string
  }>(),
  { loadingText: 'Načítám…', emptyTitle: 'Zatím tu nic není' },
)

defineEmits<{ retry: [] }>()
</script>

<template>
  <div v-if="loading" class="page-state" role="status" aria-live="polite">
    <span class="page-state__spinner" aria-hidden="true" />
    <p class="text-body-sm">{{ loadingText }}</p>
  </div>
  <div v-else-if="error" class="page-state page-state--error" role="alert">
    <p class="text-body-md-semibold">Načtení se nepovedlo</p>
    <p class="text-body-sm">{{ error }}</p>
    <AppButton variant="secondary" @click="$emit('retry')">Zkusit znovu</AppButton>
    <p v-if="STATUS_URL" class="text-body-xs">
      Pokud potíže trvají, podívej se na <a :href="STATUS_URL" target="_blank" rel="noopener">stav služby</a>.
    </p>
  </div>
  <div v-else-if="empty" class="page-state">
    <p class="text-body-md-semibold">{{ emptyTitle }}</p>
    <p v-if="emptyText" class="text-body-sm">{{ emptyText }}</p>
    <slot name="empty" />
  </div>
  <slot v-else />
</template>

<style scoped>
.page-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-2xl) var(--space-lg);
  color: var(--color-neutral-strong);
  text-align: center;
}

.page-state--error {
  color: var(--color-black-800);
}

.page-state__spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--color-primary-100);
  border-top-color: var(--color-primary-main);
  border-radius: 50%;
  animation: page-state-spin 0.9s linear infinite;
}

@keyframes page-state-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-state__spinner {
    animation-duration: 3s;
  }
}
</style>
