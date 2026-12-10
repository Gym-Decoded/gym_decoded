<script setup lang="ts">
import AppField from '../app/AppField.vue'
import { QUICK_NUTRIENT_FIELDS } from '../../lib/nutrition'

defineProps<{ disabled?: boolean }>()
const draft = defineModel<Record<string, string>>({ required: true })
</script>

<template>
  <div class="grid-2">
    <AppField
      v-for="field in QUICK_NUTRIENT_FIELDS"
      :key="field.code"
      :model-value="draft[field.code] ?? ''"
      :class="{ 'energy-field': field.code === 'energy-kcal' }"
      :label="field.code === 'energy-kcal' ? field.label : `${field.label} (volitelně)`"
      :required="field.code === 'energy-kcal'"
      :suffix="field.unit"
      :disabled="disabled"
      inputmode="decimal"
      @update:model-value="draft = { ...draft, [field.code]: $event }"
    />
  </div>
</template>

<style scoped>
.energy-field {
  grid-column: 1 / -1;
}
</style>
