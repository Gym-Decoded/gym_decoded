<script setup lang="ts">
import { reactive, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import ExerciseKindFields, { type CardioTypeValue, type ExerciseKindValue } from '../../components/workout/ExerciseKindFields.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { createExercise, getMuscleGroups, listMyExercises, updateExercise, type Exercise } from '../../lib/api/workouts'

const { userId } = useSession()
const exercises = useLoader(() => listMyExercises(userId.value!))
const groups = useLoader(getMuscleGroups)
void exercises.reload()
void groups.reload()

const form = reactive({
  id: null as number | null,
  name: '',
  muscle: '',
  kind: 'strength' as ExerciseKindValue,
  cardioType: 'other' as CardioTypeValue,
})
const error = ref<string | null>(null)
const busy = ref(false)

function edit(e: Exercise) {
  form.id = e.id
  form.name = e.name
  form.kind = e.kind === 'cardio' ? 'cardio' : 'strength'
  form.cardioType = e.cardio_type === 'walk_run' ? 'walk_run' : 'other'
  form.muscle = e.muscle_group
}

function reset() {
  form.id = null
  form.name = ''
  form.muscle = ''
  form.kind = 'strength'
  form.cardioType = 'other'
}

async function save() {
  error.value = null
  if (!form.name.trim() || form.name.length > 80 || !form.muscle) {
    error.value = form.kind === 'cardio' ? 'Zadej název (max. 80 znaků).' : 'Zadej název (max. 80 znaků) a partii.'
    return
  }
  busy.value = true
  const input = {
    name: form.name.trim(),
    muscle_group: form.muscle,
    kind: form.kind,
    cardio_type: form.kind === 'cardio' ? form.cardioType : null,
  }
  try {
    if (form.id) await updateExercise(form.id, input)
    else await createExercise({ ...input, equipment: null, description: null })
    reset()
    await exercises.reload()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function toggleArchive(e: Exercise) {
  error.value = null
  try {
    await updateExercise(e.id, { archived_at: e.archived_at ? null : new Date().toISOString() })
    await exercises.reload()
  } catch (err) {
    error.value = errorMessage(err)
  }
}

const groupName = (code: string) => groups.data.value?.find((g) => g.code === code)?.name_cs ?? code
</script>

<template>
  <div class="stack">
    <PageHeader title="Moje cviky" back="/trenink" back-label="Tréninky" />
    <form class="card" novalidate @submit.prevent="save">
      <h2 class="text-body-md-semibold">{{ form.id ? 'Upravit cvik' : 'Nový vlastní cvik' }}</h2>
      <AppField v-model="form.name" label="Název" :maxlength="80" />
      <ExerciseKindFields v-model:kind="form.kind" v-model:cardio-type="form.cardioType" v-model:muscle="form.muscle" :groups="groups.data.value ?? []" />
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <div class="form-actions">
        <AppButton type="submit" :busy="busy">{{ form.id ? 'Uložit' : 'Přidat cvik' }}</AppButton>
        <AppButton v-if="form.id" variant="text" @click="reset">Zrušit úpravu</AppButton>
      </div>
      <p class="muted text-body-xs">Společný katalog cviků upravit nelze. Archivovaný cvik zmizí z výběru, historie zůstane.</p>
    </form>
    <PageState :loading="exercises.loading.value" :error="exercises.error.value" :empty="!exercises.data.value?.length" empty-title="Zatím žádné vlastní cviky" @retry="exercises.reload">
      <ul class="list-reset card">
        <li v-for="e in exercises.data.value" :key="e.id" class="list-row">
          <span>
            <span class="text-body-sm-semibold">{{ e.name }}</span>
            <span class="muted text-body-xs"> · {{ e.kind === 'cardio' ? (e.cardio_type === 'walk_run' ? 'Kardio · chůze/běh' : 'Kardio') : groupName(e.muscle_group) }}<template v-if="e.archived_at"> · archivováno</template></span>
          </span>
          <span class="row">
            <button type="button" class="link-button text-body-sm" @click="edit(e)">Upravit</button>
            <button type="button" class="link-button text-body-sm" @click="toggleArchive(e)">{{ e.archived_at ? 'Obnovit' : 'Archivovat' }}</button>
          </span>
        </li>
      </ul>
    </PageState>
  </div>
</template>
