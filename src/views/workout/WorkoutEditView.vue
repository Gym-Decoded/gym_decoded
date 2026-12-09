<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import WorkoutExerciseList from '../../components/workout/WorkoutExerciseList.vue'
import WorkoutExercisePicker, { type PickerExercise } from '../../components/workout/WorkoutExercisePicker.vue'
import WorkoutBodyPartFilter from '../../components/workout/WorkoutBodyPartFilter.vue'
import CardioPlanItem from '../../components/workout/CardioPlanItem.vue'
import ExerciseKindFields, { type CardioTypeValue, type ExerciseKindValue } from '../../components/workout/ExerciseKindFields.vue'
import type { WorkoutExerciseItem } from '../../components/workout/workout'
import type { CardioTargets } from '../../components/workout/cardio'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import { useSession } from '../../lib/session'
import { useLoader, useMutation } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { readUserItem, writeUserItem } from '../../lib/storage'
import {
  createExercise,
  getMuscleGroups,
  getWorkout,
  saveWorkout,
  searchExercises,
  type Exercise,
  emptyCardioTargets,
  pickCardioTargets,
  type PlanExercise,
} from '../../lib/api/workouts'

const route = useRoute()
const router = useRouter()
const { userId } = useSession()

const editId = computed(() => (route.params.id ? Number(route.params.id) : null))
/** Set as soon as the routine exists on the server; the first auto-save creates it. */
const savedId = ref(editId.value)
const draftKey = computed(() => `workout-edit-${savedId.value ?? 'new'}`)

const name = ref('')
const plan = ref<PlanExercise[]>([])
const submitted = ref(false)
const loading = ref(false)
const loadError = ref<string | null>(null)

const groups = useLoader(getMuscleGroups)
void groups.reload()
const groupName = (code: string) => groups.data.value?.find((g) => g.code === code)?.name_cs ?? code

async function load() {
  const draft = readUserItem<{ name: string; plan: PlanExercise[] }>(userId.value ?? undefined, draftKey.value)
  if (draft) {
    name.value = draft.name
    plan.value = draft.plan
    return
  }
  if (!editId.value) return
  loading.value = true
  loadError.value = null
  try {
    const result = await getWorkout(editId.value)
    if (!result) throw Object.assign(new Error('missing'), { code: 'P0002' })
    name.value = result.workout.name
    plan.value = result.exercises
    savedSnapshot = snapshot()
  } catch (e) {
    loadError.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
void load()

watch([name, plan], () => {
  writeUserItem(userId.value ?? undefined, draftKey.value, { name: name.value, plan: plan.value })
  scheduleAutoSave()
}, { deep: true })

const listModel = computed<WorkoutExerciseItem[]>({
  get: () =>
    plan.value.map((p) => ({
      id: String(p.exercise_id),
      name: p.name,
      sets: p.sets,
      restSeconds: p.rest_seconds,
      kind: p.kind,
      muscleGroup: p.muscle_group,
    })),
  // Cardio items are edited in their own card (cardio slot) and removed through it.
  set: (items) => {
    const byId = new Map(plan.value.map((p) => [String(p.exercise_id), p]))
    plan.value = items.flatMap((item): PlanExercise[] => {
      const p = byId.get(item.id)
      if (!p) return []
      return p.kind === 'cardio' ? [p] : [{ ...p, sets: item.sets, rest_seconds: item.restSeconds }]
    })
  },
})

const invalidCardio = reactive(new Set<number>())

function cardioTargets(exerciseId: number): CardioTargets {
  const p = plan.value.find((x) => x.exercise_id === exerciseId)
  return p?.kind === 'cardio' ? pickCardioTargets(p) : emptyCardioTargets()
}

function updateCardio(exerciseId: number, targets: CardioTargets) {
  plan.value = plan.value.map((p) => (p.exercise_id === exerciseId && p.kind === 'cardio' ? { ...p, ...targets } : p))
}

function setCardioInvalid(exerciseId: number, invalid: boolean) {
  if (invalid) invalidCardio.add(exerciseId)
  else invalidCardio.delete(exerciseId)
}

function removeExercise(exerciseId: number) {
  invalidCardio.delete(exerciseId)
  plan.value = plan.value.filter((p) => p.exercise_id !== exerciseId)
}

// Exercise picker -------------------------------------------------------------
const pickerOpen = ref(false)
const ALL = 'Všechny partie'
const partFilter = ref(ALL)
const partOpen = ref(false)
const query = ref('')
const candidates = ref<Exercise[]>([])
const pickerLoading = ref(false)
const pickerError = ref<string | null>(null)
const plannedIds = computed(() => new Set(plan.value.map((exercise) => exercise.exercise_id)))

const partOptions = computed(() => [ALL, ...(groups.data.value ?? []).map((g) => g.name_cs)])
const partCode = computed(() => groups.data.value?.find((g) => g.name_cs === partFilter.value)?.code ?? null)

let searchTimer: ReturnType<typeof setTimeout> | undefined
async function loadCandidates() {
  pickerLoading.value = true
  pickerError.value = null
  try {
    candidates.value = await searchExercises(query.value.trim(), partCode.value)
  } catch (e) {
    pickerError.value = errorMessage(e)
  } finally {
    pickerLoading.value = false
  }
}
watch([query, partCode], () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => void loadCandidates(), 250)
})

function openPicker() {
  pickerOpen.value = true
  void loadCandidates()
}

const pickerItems = computed<PickerExercise[]>(() =>
  candidates.value.map((exercise) => {
    const filter = partCode.value
    // A result can match the filter through a secondary muscle group.
    const muscleGroup = filter && exercise.secondary_muscle_groups.includes(filter) ? filter : exercise.muscle_group
    return {
      id: String(exercise.id),
      name: exercise.name,
      description: `${groupName(muscleGroup)}${exercise.owner_id ? ' · vlastní cvik' : ''}`,
      muscleGroup,
    }
  }),
)
const pickedIds = computed(() => new Set([...plannedIds.value].map(String)))

function togglePicked(id: string, picked: boolean) {
  const exercise = candidates.value.find((candidate) => candidate.id === Number(id))
  if (!picked) removeExercise(Number(id))
  else if (exercise) addExercise(exercise)
}

function addExercise(e: Exercise) {
  if (plannedIds.value.has(e.id)) return
  const added: PlanExercise =
    e.kind === 'cardio'
      ? {
          exercise_id: e.id,
          name: e.name,
          muscle_group: e.muscle_group,
          kind: 'cardio',
          sets: 1,
          rest_seconds: 0,
          ...emptyCardioTargets(),
        }
      : { exercise_id: e.id, name: e.name, muscle_group: e.muscle_group, kind: 'strength', sets: 3, rest_seconds: 90 }
  plan.value = [...plan.value, added]
}

const newExercise = reactive({ name: '', muscle: '', kind: 'strength' as ExerciseKindValue, cardioType: 'other' as CardioTypeValue })
const newExerciseError = ref<string | null>(null)
async function addCustomExercise() {
  newExerciseError.value = null
  if (!newExercise.name.trim() || !newExercise.muscle) {
    newExerciseError.value = newExercise.kind === 'cardio' ? 'Zadej název.' : 'Zadej název a partii.'
    return
  }
  try {
    const created = await createExercise({
      name: newExercise.name.trim(),
      muscle_group: newExercise.muscle,
      equipment: null,
      description: null,
      kind: newExercise.kind,
      cardio_type: newExercise.kind === 'cardio' ? newExercise.cardioType : null,
    })
    addExercise(created)
    candidates.value = [created, ...candidates.value]
    newExercise.name = ''
  } catch (e) {
    newExerciseError.value = errorMessage(e)
  }
}

// Save --------------------------------------------------------------------------
const NAME_MAX = 16
const nameValid = computed(() => name.value.trim().length >= 1 && name.value.trim().length <= NAME_MAX)
const planValid = computed(() => plan.value.length > 0 && invalidCardio.size === 0)
const nameError = computed(() => (submitted.value && !nameValid.value ? `Zadej název (max. ${NAME_MAX} znaků).` : null))
const planError = computed(() =>
  submitted.value && plan.value.length === 0
    ? 'Přidej alespoň jeden cvik.'
    : submitted.value && invalidCardio.size > 0
      ? 'Oprav nastavení kardia.'
      : null,
)

// Auto-save: picked exercises and every other change go to the server as soon as the routine is valid.
// The payload is read when the request runs, so a new routine keeps one request id until it is created and
// save_workout applies the latest plan to it.
const save = useMutation((requestId: string) => saveWorkout(requestId, savedId.value, name.value.trim(), plan.value))

const snapshot = () => JSON.stringify({ name: name.value.trim(), plan: plan.value })
let savedSnapshot = ''
let saveTimer: ReturnType<typeof setTimeout> | undefined
let lastRequest: Promise<unknown> = Promise.resolve()

function scheduleAutoSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void autoSave(), 800)
}

async function autoSave(): Promise<number | null> {
  if (!nameValid.value || !planValid.value) return null
  if (snapshot() === savedSnapshot) return savedId.value
  if (save.state.value === 'pending') {
    scheduleAutoSave()
    return null
  }
  const current = snapshot()
  const request = save.run()
  lastRequest = request
  const id = await request
  if (!id) return null
  savedSnapshot = current
  const uid = userId.value ?? undefined
  if (savedId.value == null) {
    // Creation: drop the "new" draft, move to the id-based draft key and show the real URL without remounting.
    writeUserItem(uid, draftKey.value, null)
    savedId.value = id
    history.replaceState(history.state, '', router.resolve(`/trenink/${id}/upravit`).href)
  }
  // Changes made while the request ran stay in the draft; otherwise the server has everything.
  if (snapshot() === current) writeUserItem(uid, draftKey.value, null)
  else writeUserItem(uid, draftKey.value, { name: name.value, plan: plan.value })
  return id
}

async function submit() {
  submitted.value = true
  if (!nameValid.value || !planValid.value) return
  clearTimeout(saveTimer)
  await lastRequest
  const id = await autoSave()
  if (!id) return
  await router.push(`/trenink/${id}`)
}
</script>

<template>
  <div class="stack">
    <PageHeader :title="editId ? 'Upravit trénink' : 'Sestavit trénink'" :back="editId ? `/trenink/${editId}` : '/trenink'" back-label="Zpět" />
    <PageState :loading="loading" :error="loadError" @retry="load">
      <form class="stack" novalidate @submit.prevent="submit">
        <section class="card">
          <AppField v-model="name" label="Název tréninku" :maxlength="NAME_MAX" :hint="`${name.length}/${NAME_MAX} znaků`" :error="nameError" />
        </section>

        <section class="card" aria-labelledby="plan-title">
          <div class="row-between">
            <h2 id="plan-title" class="text-body-md-semibold">Cviky</h2>
            <AppButton variant="secondary" @click="openPicker">+ Přidat cviky</AppButton>
          </div>
          <WorkoutExerciseList v-model:exercises="listModel" mode="routine" label="Cviky v tréninku" reorderable>
            <template #cardio="{ exercise }">
              <CardioPlanItem
                :name="exercise.name"
                :targets="cardioTargets(Number(exercise.id))"
                @update:targets="updateCardio(Number(exercise.id), $event)"
                @update:invalid="setCardioInvalid(Number(exercise.id), $event)"
                @remove="removeExercise(Number(exercise.id))"
              />
            </template>
          </WorkoutExerciseList>
          <p v-if="planError" class="danger-text text-body-sm" role="alert">{{ planError }}</p>
        </section>

        <div class="editor-footer">
          <div class="stack-sm">
            <SaveStatus :state="save.state.value" :error="save.error.value" @retry="autoSave" />
            <p class="muted text-body-xs">Změny se ukládají automaticky.</p>
          </div>
          <AppButton type="submit" :busy="save.state.value === 'pending'">Hotovo</AppButton>
        </div>
      </form>
    </PageState>

    <AppDialog v-model:open="pickerOpen" title="Vybrat cviky" size="md">
      <div class="stack">
        <div class="picker-filters">
          <AppField v-model="query" label="Hledat cvik" type="search" />
          <WorkoutBodyPartFilter v-model="partFilter" v-model:open="partOpen" label="Partie" :options="partOptions" />
        </div>
        <details class="picker-custom">
          <summary class="text-body-sm-semibold">Vytvořit vlastní cvik</summary>
          <div class="stack-sm">
            <AppField v-model="newExercise.name" label="Název cviku" :maxlength="80" />
            <ExerciseKindFields
              v-model:kind="newExercise.kind"
              v-model:cardio-type="newExercise.cardioType"
              v-model:muscle="newExercise.muscle"
              :groups="groups.data.value ?? []"
            />
            <p v-if="newExerciseError" class="danger-text text-body-xs" role="alert">{{ newExerciseError }}</p>
            <AppButton variant="secondary" @click="addCustomExercise">Vytvořit a přidat</AppButton>
          </div>
        </details>
        <PageState :loading="pickerLoading && !candidates.length" :error="pickerError" :empty="!pickerLoading && !pickerItems.length" empty-title="Žádný cvik neodpovídá" @retry="loadCandidates">
          <WorkoutExercisePicker :exercises="pickerItems" :selected-ids="pickedIds" label="Dostupné cviky" @toggle="togglePicked" />
        </PageState>
      </div>
      <template #actions>
        <AppButton variant="secondary" @click="pickerOpen = false">Zavřít výběr</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.editor-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md) var(--space-lg);
  padding-top: var(--space-md);
}

.editor-footer > .app-button {
  flex: 1 1 120px;
  max-width: 240px;
  margin-inline-start: auto;
}

.picker-filters {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--space-md);
  align-items: end;
}

.picker-custom {
  padding: 0 var(--space-md);
  border-block: 1px solid var(--color-divider);
}

.picker-custom > summary {
  padding-block: 13px;
  cursor: pointer;
  color: var(--color-pill-text);
}

.picker-custom[open] {
  padding-bottom: var(--space-lg);
}

@media (width < 480px) {
  .picker-filters {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .editor-footer > .app-button {
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
