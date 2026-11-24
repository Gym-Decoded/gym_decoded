<script setup lang="ts">
import { computed, useId } from 'vue'
import StatisticsExerciseRow from './StatisticsExerciseRow.vue'
import type { ExerciseStatistics } from './statistics'

const exercises = defineModel<ExerciseStatistics[]>('exercises', { required: true })
const emit = defineEmits<{ open: [exercise: ExerciseStatistics] }>()
const titleId = useId()
const orderedExercises = computed(() =>
  [...exercises.value].sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite))),
)

function setFavorite(id: string, favorite: boolean) {
  exercises.value = exercises.value.map((exercise) => (exercise.id === id ? { ...exercise, favorite } : exercise))
}
</script>

<template>
  <section class="exercise-statistics" :aria-labelledby="titleId">
    <h2 :id="titleId" class="exercise-statistics__heading text-body-sm-semibold">Poslední výkon</h2>
    <div class="exercise-statistics__surface">
      <table :aria-labelledby="titleId">
        <colgroup>
          <col />
          <col class="exercise-statistics__weight" />
          <col class="exercise-statistics__reps" />
          <col class="exercise-statistics__favorite" />
        </colgroup>
        <thead class="text-body-xs-semibold">
          <tr>
            <th scope="col">Cvik</th>
            <th scope="col">Váha</th>
            <th scope="col">Opakování</th>
            <th scope="col" aria-label="Oblíbené"></th>
          </tr>
        </thead>
        <tbody>
          <StatisticsExerciseRow
            v-for="exercise in orderedExercises"
            :key="exercise.id"
            :name="exercise.name"
            :last-load-kg="exercise.lastLoadKg"
            :last-reps="exercise.lastReps"
            :favorite="exercise.favorite ?? false"
            :favorite-pending="exercise.favoritePending"
            @update:favorite="setFavorite(exercise.id, $event)"
            @open="emit('open', exercise)"
          />
          <tr v-if="!orderedExercises.length">
            <td colspan="4" class="exercise-statistics__empty text-body-sm">Zatím žádné zaznamenané cviky</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.exercise-statistics__heading {
  margin: 0 0 12px;
  color: var(--color-black-800);
}

.exercise-statistics__surface {
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-white);
}

.exercise-statistics table {
  width: 100%;
  table-layout: fixed;
  border-spacing: 0;
}

.exercise-statistics__weight {
  width: 72px;
}

.exercise-statistics__reps {
  width: 84px;
}

.exercise-statistics__favorite {
  width: 68px;
}

.exercise-statistics thead th {
  height: 42px;
  padding: 0 0 0 var(--space-md);
  border-bottom: 1px solid var(--color-neutral-main);
  color: var(--color-primary-800);
  font: inherit;
  text-align: left;
}

.exercise-statistics thead th:first-child {
  padding-left: var(--space-lg);
}

.exercise-statistics__empty {
  padding: var(--space-lg);
  color: var(--color-neutral-900);
}
</style>
