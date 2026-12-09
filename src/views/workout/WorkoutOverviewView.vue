<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import WorkoutExerciseList from '../../components/workout/WorkoutExerciseList.vue'
import CardioPlanItem from '../../components/workout/CardioPlanItem.vue'
import WorkoutOverviewMetadata from '../../components/workout/WorkoutOverviewMetadata.vue'
import WorkoutRecoveryLength from '../../components/workout/WorkoutRecoveryLength.vue'
import type { WorkoutExerciseItem } from '../../components/workout/workout'
import type { CardioTargets } from '../../components/workout/cardio'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useSession } from '../../lib/session'
import { useAction, useLoader, useMutation } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { duration, num } from '../../lib/format'
import { recoveryInfo, recoveryLengthLabel } from '../../lib/recovery'
import {
  deleteWorkout,
  emptyCardioTargets,
  getActiveSession,
  getWorkout,
  getWorkoutsOverview,
  pickCardioTargets,
  saveWorkout,
  setWorkoutRecovery,
  startSession,
} from '../../lib/api/workouts'

const route = useRoute()
const router = useRouter()
const { details } = useSession()
const id = computed(() => Number(route.params.id))

const data = useLoader(async () => {
  const [workout, overview, active] = await Promise.all([getWorkout(id.value), getWorkoutsOverview(), getActiveSession()])
  return { workout, overview: overview.find((o) => o.workout_id === id.value) ?? null, active }
})
void data.reload()

const plan = computed(() => data.data.value?.workout?.exercises ?? [])
const exercises = computed<WorkoutExerciseItem[]>(() =>
  plan.value.map((e) => ({
    id: String(e.exercise_id),
    name: e.name,
    sets: e.sets,
    restSeconds: e.rest_seconds,
    kind: e.kind,
    muscleGroup: e.muscle_group,
  })),
)
const hasCardio = computed(() => plan.value.some((e) => e.kind === 'cardio'))

function cardioTargets(id: string): CardioTargets {
  const e = plan.value.find((x) => String(x.exercise_id) === id)
  return e?.kind === 'cardio' ? pickCardioTargets(e) : emptyCardioTargets()
}

const summary = computed(() => {
  const o = data.data.value?.overview
  if (!o) return ''
  const sets = o.total_sets > 0 || !hasCardio.value ? `${o.total_sets} sérií · ` : ''
  return `${sets}${duration(o.estimated_duration_seconds)} · ~${num(o.estimated_energy_kcal, 0)} kcal`
})

const defaultDays = computed(() => Math.round((details.value?.default_recovery_hours ?? 72) / 24))
const recoveryDays = ref(3)
watch(
  () => data.data.value?.workout?.workout.recovery_hours,
  (hours) => (recoveryDays.value = hours ? Math.round(hours / 24) : defaultDays.value),
  { immediate: true },
)
const usesDefault = computed(() => data.data.value?.workout?.workout.recovery_hours == null)
const recoveryError = ref<string | null>(null)
const recoverySaved = ref(false)

async function saveRecovery(days: number | null) {
  recoveryError.value = null
  recoverySaved.value = false
  try {
    await setWorkoutRecovery(id.value, days == null ? null : days * 24)
    await data.reload()
    recoverySaved.value = true
  } catch (e) {
    recoveryError.value = errorMessage(e)
  }
}

// The stepper saves itself: a change away from the server value is stored after a short pause.
let recoveryTimer: ReturnType<typeof setTimeout> | undefined
watch(recoveryDays, (days) => {
  const hours = data.data.value?.workout?.workout.recovery_hours
  const serverDays = hours != null ? Math.round(hours / 24) : null
  if (days === serverDays || (serverDays == null && days === defaultDays.value)) return
  clearTimeout(recoveryTimer)
  recoveryTimer = setTimeout(() => void saveRecovery(days), 600)
})

const start = useAction(async () => {
  if (!data.data.value?.active) await startSession(id.value)
  await router.push('/trenink/probiha')
}, 'Trénink se nepodařilo spustit.')

// The copy keeps one request id until it succeeds, so a retry never creates a second copy.
const copy = useMutation(async (requestId: string) => {
  const w = data.data.value?.workout
  if (!w) return
  const newId = await saveWorkout(requestId, null, `${w.workout.name} (kopie)`.slice(0, 80), w.exercises)
  await router.push(`/trenink/${newId}/upravit`)
})

const confirmDelete = ref(false)
const remove = useAction(async () => {
  await deleteWorkout(id.value)
  confirmDelete.value = false
  await router.push('/trenink')
})
</script>

<template>
  <div class="stack">
    <PageState :loading="data.loading.value" :error="data.error.value" :empty="!!data.data.value && !data.data.value.workout" empty-title="Trénink neexistuje" @retry="data.reload">
      <template v-if="data.data.value?.workout">
        <PageHeader :title="data.data.value.workout.workout.name" back="/trenink" back-label="Tréninky">
          <WorkoutOverviewMetadata v-if="summary" class="overview-summary" :summary="summary" />
        </PageHeader>

        <p v-if="data.data.value.active && data.data.value.active.workout_id !== id" class="notice notice--warning text-body-sm">
          Právě máš rozpracovaný trénink „{{ data.data.value.active.name }}“. Nejdřív ho dokonči nebo ukonči.
        </p>

        <AppButton block :busy="start.busy.value" :disabled="!exercises.length || (!!data.data.value.active && data.data.value.active.workout_id !== id)" @click="start.run()">
          {{ data.data.value.active?.workout_id === id ? 'Pokračovat v tréninku' : 'Spustit trénink' }}
        </AppButton>

        <section class="card" aria-labelledby="overview-exercises">
          <div class="row-between">
            <h2 id="overview-exercises" class="text-body-md-semibold">Cviky</h2>
            <AppButton variant="text" :to="`/trenink/${id}/upravit`">Upravit sestavu</AppButton>
          </div>
          <WorkoutExerciseList :exercises="exercises" mode="overview" label="Cviky, série a pauzy">
            <template #cardio="{ exercise }">
              <CardioPlanItem readonly :name="exercise.name" :targets="cardioTargets(exercise.id)" />
            </template>
          </WorkoutExerciseList>
        </section>

        <section class="card" aria-labelledby="recovery-title">
          <h2 id="recovery-title" class="text-body-md-semibold">Regenerace</h2>
          <p v-if="data.data.value.overview?.last_completed_at" class="text-body-sm">
            Stav: <span class="badge" :class="`badge--${recoveryInfo(data.data.value.overview.ready_at).status}`">{{ recoveryInfo(data.data.value.overview.ready_at).label }}</span>
          </p>
          <p v-else class="text-body-sm">Trénink zatím nebyl dokončen – je připravený.</p>
          <WorkoutRecoveryLength v-model="recoveryDays" label="Délka odpočtu pro tento trénink" :min="1" :max="14" />
          <div class="form-actions">
            <AppButton variant="text" :disabled="usesDefault" @click="saveRecovery(null)">Použít výchozí délku ({{ recoveryLengthLabel(defaultDays * 24) }})</AppButton>
          </div>
          <p class="muted text-body-xs" role="status">
            {{ usesDefault ? 'Používá se výchozí délka z Nastavení.' : 'Má vlastní délku odpočtu.' }} Změny se ukládají automaticky.<template v-if="recoverySaved"> Uloženo.</template>
          </p>
        </section>

        <p v-if="start.error.value || recoveryError || copy.error.value" class="danger-text text-body-sm" role="alert">
          {{ start.error.value || recoveryError || copy.error.value }}
        </p>
        <div class="overview-actions">
          <AppButton block variant="secondary" :busy="copy.state.value === 'pending'" @click="copy.run()">Kopírovat trénink</AppButton>
          <AppButton block variant="danger" @click="confirmDelete = true">Smazat</AppButton>
        </div>
      </template>
    </PageState>
    <AppDialog
      v-model:open="confirmDelete"
      title="Smazat trénink?"
      :description="`Trénink „${data.data.value?.workout?.workout.name ?? ''}“ se nenávratně smaže. Dokončené tréninky v historii zůstanou.`"
    >
      <p v-if="remove.error.value" class="danger-text text-body-sm" role="alert">{{ remove.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="remove.busy.value" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remove.busy.value" @click="remove.run()">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.overview-summary {
  font-size: var(--font-size-body-sm);
  text-transform: none;
}

.overview-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.overview-actions :deep(.app-button) {
  padding-inline: var(--space-sm);
  white-space: normal;
  text-align: center;
}
</style>
