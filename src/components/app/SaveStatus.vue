<script setup lang="ts">
import type { MutationState } from '../../lib/mutation'

defineProps<{ state: MutationState; error?: string | null; savedText?: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <p class="save-status text-body-xs" :class="`save-status--${state}`" role="status" aria-live="polite">
    <template v-if="state === 'pending'">Ukládám…</template>
    <template v-else-if="state === 'saved'">{{ savedText ?? 'Uloženo' }}</template>
    <template v-else-if="state === 'error'">
      Neuloženo: {{ error }}
      <button type="button" class="save-status__retry" @click="$emit('retry')">Zkusit znovu</button>
    </template>
  </p>
</template>

<style scoped>
.save-status {
  min-height: 18px;
  color: var(--color-neutral-strong);
}

.save-status--saved {
  color: #0a7a45;
}

.save-status--error {
  color: var(--color-state-danger-strong);
}

.save-status__retry {
  min-height: 32px;
  margin-left: var(--space-sm);
  padding: 0 var(--space-md);
  border: 1px solid currentColor;
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  cursor: pointer;
}
</style>
