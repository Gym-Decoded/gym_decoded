<script setup lang="ts">
import { useId } from 'vue'
import ShopSecondaryButton from '../shop/ShopSecondaryButton.vue'
import ShopTextLink from '../shop/ShopTextLink.vue'

defineProps<{ title: string }>()
defineEmits<{ overview: []; edit: []; rename: []; delete: []; close: [] }>()
const titleId = useId()
</script>

<template>
  <section class="workout-card-actions" :aria-labelledby="titleId" @keydown.esc.prevent.stop="$emit('close')">
    <h2 :id="titleId" class="text-body-md-semibold">{{ title }}</h2>
    <ShopSecondaryButton label="Otevřít přehled" compact @click="$emit('overview')" />
    <ShopSecondaryButton label="Upravit sestavu" compact @click="$emit('edit')" />
    <ShopSecondaryButton label="Přejmenovat" compact @click="$emit('rename')" />
    <button type="button" class="workout-card-actions__delete text-body-md-semibold" @click="$emit('delete')">Smazat</button>
    <ShopTextLink label="Zavřít" touch-target @click="$emit('close')" />
  </section>
</template>

<style scoped>
.workout-card-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  max-width: 310px;
  padding: var(--space-xl);
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  box-shadow: 0 8px 12px rgb(20 36 59 / 16%);
}

.workout-card-actions__delete {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--color-state-danger-strong);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-state-danger-strong);
  cursor: pointer;
}

.workout-card-actions__delete:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
