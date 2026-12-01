<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import WorkoutCard from '../../components/workout/WorkoutCard.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import { useLoader } from '../../lib/mutation'
import { useNow } from '../../lib/dates'
import { duration, num } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { recoveryInfo, recoveryLengthLabel, sortByReadiness } from '../../lib/recovery'
import {
  deleteWorkout,
  getActiveSession,
  getWorkoutsOverview,
  renameWorkout,
  setWorkoutFavorite,
  type WorkoutOverview,
} from '../../lib/api/workouts'

const router = useRouter()
const overview = useLoader(getWorkoutsOverview)
const active = useLoader(getActiveSession)
void overview.reload()
void active.reload()

const clock = useNow(60_000)
onMounted(clock.start)
onBeforeUnmount(clock.stop)

const sorted = computed(() =>
  sortByReadiness(overview.data.value ?? [], clock.now.value)
    .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite)),
)
const favoriteError = ref<string | null>(null)
const pendingFavorites = reactive(new Set<number>())

// The overview is a shallow ref, so the row is replaced (not mutated) for the star to re-render at once.
function setFavoriteLocally(workoutId: number, value: boolean) {
  const rows = overview.data.value
  if (rows) overview.data.value = rows.map((r) => (r.workout_id === workoutId ? { ...r, is_favorite: value } : r))
}

async function toggleFavorite(w: WorkoutOverview, value: boolean) {
  if (pendingFavorites.has(w.workout_id)) return
  pendingFavorites.add(w.workout_id)
  favoriteError.value = null
  setFavoriteLocally(w.workout_id, value)
  try {
    await setWorkoutFavorite(w.workout_id, value)
  } catch (e) {
    setFavoriteLocally(w.workout_id, !value)
    favoriteError.value = errorMessage(e)
  } finally {
    pendingFavorites.delete(w.workout_id)
  }
}

function recoveryText(w: WorkoutOverview) {
  const info = recoveryInfo(w.ready_at, clock.now.value)
  return w.last_completed_at ? `${info.label} · odpočet ${recoveryLengthLabel(w.recovery_hours)}` : 'Připraveno'
}

// Rename and delete from the card's ellipsis menu ------------------------------
const NAME_MAX = 16
const renaming = ref<WorkoutOverview | null>(null)
const renameOpen = computed({ get: () => renaming.value !== null, set: (v) => { if (!v) renaming.value = null } })
const renameText = ref('')
const renameBusy = ref(false)
const renameError = ref<string | null>(null)

function openRename(w: WorkoutOverview) {
  renameText.value = w.name
  renameError.value = null
  renaming.value = w
}

async function confirmRename() {
  const w = renaming.value
  const name = renameText.value.trim()
  if (!w) return
  if (name.length < 1 || name.length > NAME_MAX) {
    renameError.value = `Zadej název (max. ${NAME_MAX} znaků).`
    return
  }
  renameBusy.value = true
  renameError.value = null
  try {
    await renameWorkout(w.workout_id, name)
    const rows = overview.data.value
    if (rows) overview.data.value = rows.map((r) => (r.workout_id === w.workout_id ? { ...r, name } : r))
    renaming.value = null
  } catch (e) {
    renameError.value = errorMessage(e)
  } finally {
    renameBusy.value = false
  }
}

const deleting = ref<WorkoutOverview | null>(null)
const deleteOpen = computed({ get: () => deleting.value !== null, set: (v) => { if (!v) deleting.value = null } })
const deleteBusy = ref(false)
const deleteError = ref<string | null>(null)

async function confirmDelete() {
  const w = deleting.value
  if (!w) return
  deleteBusy.value = true
  deleteError.value = null
  try {
    await deleteWorkout(w.workout_id)
    overview.data.value = (overview.data.value ?? []).filter((r) => r.workout_id !== w.workout_id)
    deleting.value = null
  } catch (e) {
    deleteError.value = errorMessage(e)
  } finally {
    deleteBusy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Trénink">
      <template #actions>
        <AppButton to="/trenink/novy">+ Nový trénink</AppButton>
      </template>
    </PageHeader>

    <section v-if="active.data.value" class="notice row-between" role="status">
      <span class="text-body-sm">Máš rozpracovaný trénink „{{ active.data.value.name }}“.</span>
      <AppButton to="/trenink/probiha">Pokračovat</AppButton>
    </section>

    <p v-if="favoriteError" class="danger-text text-body-sm" role="alert">{{ favoriteError }}</p>

    <PageState
      :loading="overview.loading.value"
      :error="overview.error.value"
      :empty="!sorted.length"
      empty-title="Zatím nemáš žádný trénink"
      empty-text="Sestav si první trénink z katalogu cviků."
      @retry="overview.reload"
    >
      <template #empty>
        <AppButton to="/trenink/novy">Sestavit trénink</AppButton>
      </template>
      <ul class="list-reset grid-2">
        <li v-for="w in sorted" :key="w.workout_id">
          <WorkoutCard
            :title="w.name"
            :meta="`${w.exercise_count} ${w.exercise_count === 1 ? 'cvik' : w.exercise_count < 5 ? 'cviky' : 'cviků'} · ${w.total_sets} sérií`"
            workout-type="Síla"
            :duration-estimate="duration(w.estimated_duration_seconds)"
            :calorie-estimate="`~${num(w.estimated_energy_kcal, 0)} kcal`"
            :recovery="recoveryText(w)"
            :recovery-status="recoveryInfo(w.ready_at, clock.now.value).status"
            :recovery-days="Math.round(w.recovery_hours / 24)"
            :hours-since-completion="null"
            :favorite="w.is_favorite"
            :favorite-pending="pendingFavorites.has(w.workout_id)"
            @update:favorite="toggleFavorite(w, $event)"
            @open="router.push(`/trenink/${w.workout_id}`)"
            @overview="router.push(`/trenink/${w.workout_id}`)"
            @edit="router.push(`/trenink/${w.workout_id}/upravit`)"
            @rename="openRename(w)"
            @delete="deleting = w"
          />
        </li>
      </ul>
    </PageState>

    <div class="workout-links">
      <AppButton variant="secondary" to="/trenink/historie">Historie tréninků</AppButton>
      <AppButton variant="secondary" to="/trenink/cviky">Moje cviky</AppButton>
    </div>

    <AppDialog v-model:open="renameOpen" title="Přejmenovat trénink">
      <form class="stack-sm" novalidate @submit.prevent="confirmRename">
        <AppField v-model="renameText" label="Název tréninku" :maxlength="NAME_MAX" :hint="`${renameText.length}/${NAME_MAX} znaků`" :error="renameError" />
      </form>
      <template #actions>
        <AppButton variant="secondary" :disabled="renameBusy" @click="renaming = null">Zrušit</AppButton>
        <AppButton :busy="renameBusy" @click="confirmRename">Přejmenovat</AppButton>
      </template>
    </AppDialog>

    <AppDialog
      v-model:open="deleteOpen"
      title="Smazat trénink?"
      :description="`Trénink „${deleting?.name ?? ''}“ se nenávratně smaže. Dokončené tréninky v historii zůstanou.`"
    >
      <p v-if="deleteError" class="danger-text text-body-sm" role="alert">{{ deleteError }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="deleteBusy" @click="deleting = null">Zrušit</AppButton>
        <AppButton variant="danger" :busy="deleteBusy" @click="confirmDelete">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.workout-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.workout-links > a {
  padding-inline: var(--space-sm);
  text-align: center;
  white-space: normal;
}
</style>
