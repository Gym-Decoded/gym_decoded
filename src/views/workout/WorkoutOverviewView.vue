<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import WorkoutExerciseList from '../../components/workout/WorkoutExerciseList.vue'
import CardioPlanItem from '../../components/workout/CardioPlanItem.vue'
import WorkoutOverviewMetadata from '../../components/workout/WorkoutOverviewMetadata.vue'
import WorkoutRecoveryLength from '../../components/workout/WorkoutRecoveryLength.vue'
import type { WorkoutExerciseItem } from '../../components/workout/workout'
import type { CardioTargetsValue } from '../../components/workout/cardio'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { duration, num } from '../../lib/format'
import { newRequestId } from '../../lib/storage'
import { recoveryInfo, recoveryLengthLabel } from '../../lib/recovery'
import {
  deleteWorkout,
  getActiveSession,
  getMuscleGroups,
  getWorkout,
  getWorkoutsOverview,
  saveWorkout,
  setWorkoutRecovery,
  startSession,
} from '../../lib/api/workouts'

const route = useRoute()
const router = useRouter()
const { details } = useSession()
const id = computed(() => Number(route.params.id))

const data = useLoader(async () => {
  const [workout, overview, active, groups] = await Promise.all([getWorkout(id.value), getWorkoutsOverview(), getActiveSession(), getMuscleGroups()])
  return { workout, overview: overview.find((o) => o.workout_id === id.value) ?? null, active, groups }
})
void data.reload()

const plan = computed(() => data.data.value?.workout?.exercises ?? [])
const exercises = computed<WorkoutExerciseItem[]>(() =>
  plan.value.map((e) => ({
    id: String(e.exercise_id),
    name: e.name,
    description: data.data.value?.groups.find((g) => g.code === e.muscle_group)?.name_cs ?? '',
    sets: e.sets,
    restSeconds: e.rest_seconds,
    kind: e.kind,
  })),
)
const hasCardio = computed(() => plan.value.some((e) => e.kind === 'cardio'))

function cardioTargets(id: string): CardioTargetsValue {
  const e = plan.value.find((x) => String(x.exercise_id) === id)
  return {
    cardio_mode: e?.cardio_mode ?? 'stopwatch',
    target_duration_seconds: e?.target_duration_seconds ?? null,
    target_speed_kmh: e?.target_speed_kmh ?? null,
    target_incline_pct: e?.target_incline_pct ?? null,
    target_level: e?.target_level ?? null,
  }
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
const actionError = ref<string | null>(null)
const busy = ref(false)
const recoverySaved = ref(false)

async function saveRecovery(days: number | null) {
  actionError.value = null
  recoverySaved.value = false
  try {
    await setWorkoutRecovery(id.value, days == null ? null : days * 24)
    await data.reload()
    recoverySaved.value = true
  } catch (e) {
    actionError.value = errorMessage(e)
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

async function start() {
  actionError.value = null
  busy.value = true
  try {
    if (!data.data.value?.active) await startSession(id.value)
    await router.push('/trenink/probiha')
  } catch (e) {
    actionError.value = errorMessage(e, 'Trénink se nepodařilo spustit.')
  } finally {
    busy.value = false
  }
}

const copyRequestId = newRequestId()
async function copy() {
  const w = data.data.value?.workout
  if (!w) return
  try {
    const newId = await saveWorkout(copyRequestId, null, `${w.workout.name} (kopie)`.slice(0, 80), w.exercises)
    await router.push(`/trenink/${newId}/upravit`)
  } catch (e) {
    actionError.value = errorMessage(e)
  }
}

const confirmDelete = ref(false)
const deleteBusy = ref(false)
async function doDelete() {
  deleteBusy.value = true
  try {
    await deleteWorkout(id.value)
    confirmDelete.value = false
    await router.push('/trenink')
  } catch (e) {
    confirmDelete.value = false
    actionError.value = errorMessage(e)
  } finally {
    deleteBusy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageState :loading="data.loading.value" :error="data.error.value" :empty="!!data.data.value && !data.data.value.workout" empty-title="Trénink neexistuje" @retry="data.reload">
      <template v-if="data.data.value?.workout">
        <PageHeader :title="data.data.value.workout.workout.name" back="/trenink" back-label="Tréninky">
          <WorkoutOverviewMetadata v-if="summary" :summary="summary" />
        </PageHeader>

        <p v-if="data.data.value.active && data.data.value.active.workout_id !== id" class="notice notice--warning text-body-sm">
          Právě máš rozpracovaný trénink „{{ data.data.value.active.name }}“. Nejdřív ho dokonči nebo ukonči.
        </p>

        <section class="card">
          <WorkoutExerciseList :exercises="exercises" mode="overview" label="Cviky, série a pauzy">
            <template #cardio="{ exercise }">
              <CardioPlanItem readonly :name="exercise.name" :targets="cardioTargets(exercise.id)" />
            </template>
          </WorkoutExerciseList>
          <div class="overview-actions">
            <AppButton block :busy="busy" :disabled="!exercises.length || (!!data.data.value.active && data.data.value.active.workout_id !== id)" @click="start">
              {{ data.data.value.active?.workout_id === id ? 'Pokračovat v tréninku' : 'Spustit trénink' }}
            </AppButton>
            <AppButton block variant="secondary" :to="`/trenink/${id}/upravit`">Upravit sestavu</AppButton>
          </div>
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

        <p v-if="actionError" class="danger-text text-body-sm" role="alert">{{ actionError }}</p>
        <div class="overview-actions">
          <AppButton block variant="secondary" @click="copy">Kopírovat trénink</AppButton>
          <AppButton block variant="danger" @click="confirmDelete = true">Smazat</AppButton>
        </div>
      </template>
    </PageState>
    <AppDialog
      v-model:open="confirmDelete"
      title="Smazat trénink?"
      :description="`Trénink „${data.data.value?.workout?.workout.name ?? ''}“ se nenávratně smaže. Dokončené tréninky v historii zůstanou.`"
    >
      <template #actions>
        <AppButton variant="secondary" :disabled="deleteBusy" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="deleteBusy" @click="doDelete">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.overview-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.overview-actions :deep(.app-button) {
  padding-inline: var(--space-sm);
}
</style>
