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
    <h2 :id="titleId" class="exercise-statistics__heading text-heading-xs-m">Poslední výkon</h2>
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
            <th scope="col">
              <span class="exercise-statistics__desktop-label">Cvik</span>
              <span class="exercise-statistics__mobile-label">Cvik a výkon</span>
            </th>
            <th scope="col" class="exercise-statistics__weight">Váha</th>
            <th scope="col" class="exercise-statistics__reps">Opakování</th>
            <th scope="col" aria-label="Oblíbené"></th>
          </tr>
        </thead>
        <TransitionGroup tag="tbody" name="exercise-statistics-row">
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
          <tr v-if="!orderedExercises.length" key="empty">
            <td colspan="4" class="exercise-statistics__empty text-body-sm">Zatím žádné zaznamenané cviky</td>
          </tr>
        </TransitionGroup>
      </table>
    </div>
  </section>
</template>

<style scoped>
.exercise-statistics__heading {
  margin: 0 0 var(--space-lg);
  color: var(--color-black-800);
}

.exercise-statistics__surface {
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.exercise-statistics table {
  width: 100%;
  table-layout: fixed;
  border-spacing: 0;
}

.exercise-statistics__weight {
  width: 18%;
}

.exercise-statistics__reps {
  width: 20%;
}

.exercise-statistics__favorite {
  width: 48px;
}

.exercise-statistics thead th {
  height: 42px;
  padding: 0 var(--space-sm);
  border-bottom: 1px solid var(--color-divider);
  background: var(--color-neutral-100);
  color: var(--color-neutral-strong);
  font: inherit;
  text-align: left;
}

.exercise-statistics thead th:first-child {
  padding-left: var(--space-md);
}

.exercise-statistics__empty {
  padding: var(--space-lg);
  color: var(--color-neutral-900);
}

.exercise-statistics__mobile-label {
  display: none;
}

@media (prefers-reduced-motion: no-preference) {
  .exercise-statistics-row-move {
    transition: transform 200ms cubic-bezier(0.2, 0.75, 0.3, 1);
  }
}

@media (width < 560px) {
  .exercise-statistics__weight,
  .exercise-statistics__reps,
  .exercise-statistics__desktop-label {
    display: none;
  }

  .exercise-statistics__mobile-label {
    display: inline;
  }
}
</style>
