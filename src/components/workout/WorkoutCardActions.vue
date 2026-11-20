<script setup lang="ts">
import { useId } from 'vue'
import ShopSecondaryButton from '../shop/ShopSecondaryButton.vue'
import ShopTextLink from '../shop/ShopTextLink.vue'

defineProps<{ title: string }>()
defineEmits<{ overview: []; edit: []; close: [] }>()
const titleId = useId()
</script>

<template>
  <section class="workout-card-actions" :aria-labelledby="titleId" @keydown.esc.prevent.stop="$emit('close')">
    <h2 :id="titleId" class="text-body-md-semibold">{{ title }}</h2>
    <ShopSecondaryButton label="Otevřít přehled" compact @click="$emit('overview')" />
    <ShopSecondaryButton label="Upravit sestavu" compact @click="$emit('edit')" />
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
</style>
