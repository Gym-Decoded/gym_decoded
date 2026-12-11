<script setup lang="ts">
import { ref } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppField from '../app/AppField.vue'
import { logCoachingWorkout, type CoachingExerciseInput } from '../../lib/api/coaching'
import { searchExercises } from '../../lib/api/workouts'
import { parseDecimal } from '../../lib/format'
import { useAction, useMutation } from '../../lib/mutation'

const props = defineProps<{ relationshipId: string; day: string }>()
const emit = defineEmits<{ saved: []; rejected: [] }>()
const name = ref('')
const minutes = ref('')
const exerciseId = ref('')
const exercises = ref<{ id: number; name: string; sets: { reps: string; load: string }[] }[]>([])
const choices = ref<{ value: string; label: string }[]>([])
const formError = ref('')
const newSet = () => ({ reps: '', load: '0' })
const save = useMutation(logCoachingWorkout, 'Trénink se nepodařilo zapsat.')

const loadExercises = useAction(async () => {
  const catalogue = await searchExercises('', null)
  choices.value = catalogue.filter((exercise) => exercise.kind === 'strength' && exercise.owner_id === null)
    .map((exercise) => ({ value: String(exercise.id), label: exercise.name }))
})
void loadExercises.run()

function addExercise() {
  const option = choices.value.find((choice) => choice.value === exerciseId.value)
  if (!option || exercises.value.length >= 20) return
  exercises.value.push({ id: Number(option.value), name: option.label, sets: [newSet()] })
  exerciseId.value = ''
}

async function submit() {
  const duration = Number(minutes.value)
  if (!name.value.trim() || !Number.isInteger(duration) || duration < 1 || duration > 1440) {
    formError.value = 'Zadej název a délku tréninku od 1 do 1 440 minut.'
    return
  }

  const payload: CoachingExerciseInput[] = []
  for (const exercise of exercises.value) {
    const sets = []
    for (const set of exercise.sets) {
      const reps = parseDecimal(set.reps)
      const load = parseDecimal(set.load)
      if (reps === null || !Number.isInteger(reps) || reps < 1 || reps > 200 || load === null || load < 0 || load > 1000) {
        formError.value = 'U každé série zadej 1 až 200 opakování a zátěž od 0 do 1 000 kg.'
        return
      }
      sets.push({ reps, load_kg: load })
    }
    payload.push({ exercise_id: exercise.id, sets })
  }
  formError.value = ''
  const result = await save.run(props.relationshipId, props.day, name.value.trim(), duration, payload)
  if (result !== undefined) emit('saved')
  else emit('rejected')
}
</script>

<template>
  <form class="stack" @submit.prevent="submit">
    <fieldset class="coaching-workout-fields stack" :disabled="save.state.value === 'pending'">
      <AppField v-model="name" label="Název tréninku" :maxlength="80" required />
      <AppField v-model="minutes" label="Délka tréninku" inputmode="numeric" suffix="min" required />
      <section class="stack-sm" aria-label="Cviky v tréninku">
        <h3 class="text-body-md-semibold">Silové cviky</h3>
        <p v-if="loadExercises.error.value" class="danger-text text-body-sm" role="alert">{{ loadExercises.error.value }}</p>
        <AppButton v-if="loadExercises.error.value" variant="secondary" @click="loadExercises.run()">Načíst cviky znovu</AppButton>
        <article v-for="(exercise, exerciseIndex) in exercises" :key="exerciseIndex" class="coaching-exercise stack-sm">
          <div class="coaching-exercise__heading">
            <h4 class="text-body-sm-semibold">{{ exercise.name }}</h4>
            <AppButton variant="text" :aria-label="`Odebrat cvik ${exercise.name}`" @click="exercises.splice(exerciseIndex, 1)">Odebrat cvik</AppButton>
          </div>
          <div v-for="(set, setIndex) in exercise.sets" :key="setIndex" class="coaching-set">
            <AppField v-model="set.reps" :label="`Opakování · ${setIndex + 1}. série`" inputmode="numeric" required />
            <AppField v-model="set.load" :label="`Zátěž · ${setIndex + 1}. série`" inputmode="decimal" suffix="kg" required />
            <AppButton
              v-if="exercise.sets.length > 1"
              variant="text"
              :aria-label="`Odebrat ${setIndex + 1}. sérii cviku ${exercise.name}`"
              @click="exercise.sets.splice(setIndex, 1)"
            >×</AppButton>
          </div>
          <AppButton variant="secondary" :disabled="exercise.sets.length >= 20" @click="exercise.sets.push(newSet())">Přidat sérii</AppButton>
        </article>
        <div v-if="choices.length && exercises.length < 20" class="coaching-exercise-picker">
          <AppField v-model="exerciseId" label="Cvik (volitelné)" :select-options="[{ value: '', label: 'Vyber cvik' }, ...choices]" />
          <AppButton variant="secondary" :disabled="!exerciseId" @click="addExercise">Přidat cvik</AppButton>
        </div>
      </section>
    </fieldset>
    <p v-if="formError || save.error.value" class="danger-text text-body-sm" role="alert">{{ formError || save.error.value }}</p>
    <AppButton type="submit" :busy="save.state.value === 'pending'">Zapsat trénink</AppButton>
  </form>
</template>

<style scoped>
.coaching-workout-fields {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.coaching-exercise {
  padding: var(--space-md);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
}

.coaching-exercise__heading,
.coaching-exercise-picker,
.coaching-set {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-sm);
}

.coaching-exercise__heading {
  align-items: center;
  justify-content: space-between;
}

.coaching-set > :deep(.app-field) {
  flex: 1 1 106px;
  min-width: 0;
}

.coaching-exercise-picker > :first-child {
  flex: 1 1 190px;
}
</style>
