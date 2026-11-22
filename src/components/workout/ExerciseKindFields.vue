<script setup lang="ts">
import { watch } from 'vue'

export type ExerciseKindValue = 'strength' | 'cardio'
export type CardioTypeValue = 'walk_run' | 'other'

defineProps<{
  /** Muscle groups for strength exercises. */
  groups: { code: string; name_cs: string }[]
}>()

const kind = defineModel<ExerciseKindValue>('kind', { default: 'strength' })
const cardioType = defineModel<CardioTypeValue>('cardioType', { default: 'other' })
const muscle = defineModel<string>('muscle', { default: '' })

// Cardio exercises always belong to the Kardio group; strength needs an explicit choice.
watch(kind, (value, before) => {
  if (value === 'cardio') muscle.value = 'cardio'
  else if (before === 'cardio' && muscle.value === 'cardio') muscle.value = ''
})
</script>

<template>
  <label class="stack-sm">
    <span class="text-body-sm-semibold">Druh</span>
    <select v-model="kind" class="select">
      <option value="strength">Posilování (série a opakování)</option>
      <option value="cardio">Kardio (měří se čas)</option>
    </select>
  </label>
  <label v-if="kind === 'cardio'" class="stack-sm">
    <span class="text-body-sm-semibold">Typ kardia</span>
    <select v-model="cardioType" class="select">
      <option value="walk_run">Chůze nebo běh (pás) – kalorie z rychlosti a sklonu</option>
      <option value="other">Jiné (kolo, eliptical, veslo…)</option>
    </select>
  </label>
  <label v-else class="stack-sm">
    <span class="text-body-sm-semibold">Partie</span>
    <select v-model="muscle" class="select">
      <option value="" disabled>Vyber partii</option>
      <option v-for="g in groups" :key="g.code" :value="g.code">{{ g.name_cs }}</option>
    </select>
  </label>
</template>
