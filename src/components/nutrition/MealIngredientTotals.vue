<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ weightGrams: number; proteinGrams: number; carbGrams: number; fatGrams: number }>()
const totals = computed(() => [
  { label: 'Celkem', amount: props.weightGrams },
  { label: 'Bílkoviny', amount: props.proteinGrams },
  { label: 'Sacharidy', amount: props.carbGrams },
  { label: 'Tuky', amount: props.fatGrams },
])
const formatter = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 })
</script>

<template>
  <dl class="ingredient-totals">
    <div v-for="total in totals" :key="total.label" class="ingredient-totals__item">
      <dt class="text-body-xs">{{ total.label }}</dt>
      <dd>
        <span class="text-body-sm-semibold">{{ formatter.format(total.amount) }}</span>
        <span class="text-body-xs">g</span>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.ingredient-totals {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-md);
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid var(--color-neutral-200);
}

.ingredient-totals__item {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.ingredient-totals dd {
  display: flex;
  align-items: baseline;
  gap: var(--space-sm);
  margin: 0;
}

.ingredient-totals .text-body-xs {
  color: var(--color-neutral-strong);
}
</style>
