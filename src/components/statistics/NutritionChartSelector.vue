<script setup lang="ts">
import { computed } from 'vue'
import StatisticsDropdown from './StatisticsDropdown.vue'

const props = withDefaults(defineProps<{ options?: string[] }>(), {
  options: () => ['Energie z makroživin', 'Kalorie', 'Protein', 'Sacharidy', 'Tuky'],
})

const selected = defineModel<string>({ default: 'Energie z makroživin' })
const open = defineModel<boolean>('open', { default: false })
const options = computed(() => props.options.map((label) => ({ value: label, label })))
</script>

<template>
  <StatisticsDropdown v-model="selected" v-model:open="open" label="Metrika grafu" :options="options" embedded />
</template>
