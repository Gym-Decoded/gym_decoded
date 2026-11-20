<script setup lang="ts">
import { useId } from 'vue'
import ShopSecondaryButton from '../shop/ShopSecondaryButton.vue'
import ShopTextLink from '../shop/ShopTextLink.vue'

withDefaults(defineProps<{ showMoreMethods?: boolean }>(), { showMoreMethods: true })
defineEmits<{ compose: []; moreMethods: [] }>()
const titleId = useId()
</script>

<template>
  <section class="my-meals-quick-log" :aria-labelledby="titleId">
    <h2 :id="titleId" class="text-body-md-semibold">Moje jídla</h2>
    <ShopSecondaryButton label="Sestavit vlastní jídlo" compact @click="$emit('compose')" />
    <ShopTextLink v-if="showMoreMethods" label="Další způsoby zápisu" @click="$emit('moreMethods')" />
  </section>
</template>

<style scoped>
.my-meals-quick-log {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
}
</style>
