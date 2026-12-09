<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import WorkoutCard from '../../components/workout/WorkoutCard.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import { useLoader, useTargetDialog } from '../../lib/mutation'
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
const renameText = ref('')
const rename = useTargetDialog(async (w: WorkoutOverview, name: string) => {
  await renameWorkout(w.workout_id, name)
  const rows = overview.data.value
  if (rows) overview.data.value = rows.map((r) => (r.workout_id === w.workout_id ? { ...r, name } : r))
})

function openRename(w: WorkoutOverview) {
  renameText.value = w.name
  rename.show(w)
}

function confirmRename() {
  const name = renameText.value.trim()
  if (name.length < 1 || name.length > NAME_MAX) rename.error.value = `Zadej název (max. ${NAME_MAX} znaků).`
  else void rename.confirm(name)
}

const remove = useTargetDialog(async (w: WorkoutOverview) => {
  await deleteWorkout(w.workout_id)
  overview.data.value = (overview.data.value ?? []).filter((r) => r.workout_id !== w.workout_id)
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Trénink">
      <template #actions>
        <AppButton to="/trenink/novy">+ Nový trénink</AppButton>
      </template>
    </PageHeader>

    <section v-if="active.data.value" class="card workout-resume" aria-labelledby="resume-name">
      <div class="stack-sm">
        <p class="text-body-xs-semibold workout-resume__label">Rozpracovaný trénink</p>
        <h2 id="resume-name" class="text-body-lg-semibold">{{ active.data.value.name }}</h2>
      </div>
      <AppButton to="/trenink/probiha">Pokračovat</AppButton>
    </section>

    <nav class="workout-links" aria-label="Sekce tréninku">
      <RouterLink to="/trenink/historie" class="workout-link text-body-sm-semibold">
        Historie tréninků <AppIcon name="arrow-sm" />
      </RouterLink>
      <RouterLink to="/trenink/cviky" class="workout-link text-body-sm-semibold">
        Moje cviky <AppIcon name="arrow-sm" />
      </RouterLink>
    </nav>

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
      <h2 class="text-body-md-semibold">Moje sestavy</h2>
      <ul class="list-reset grid-2 workout-grid" aria-label="Moje sestavy">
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
            @delete="remove.show(w)"
          />
        </li>
      </ul>
    </PageState>

    <AppDialog v-model:open="rename.open.value" title="Přejmenovat trénink">
      <form class="stack-sm" novalidate @submit.prevent="confirmRename">
        <AppField v-model="renameText" label="Název tréninku" :maxlength="NAME_MAX" :hint="`${renameText.length}/${NAME_MAX} znaků`" :error="rename.error.value" />
      </form>
      <template #actions>
        <AppButton variant="secondary" :disabled="rename.busy.value" @click="rename.open.value = false">Zrušit</AppButton>
        <AppButton :busy="rename.busy.value" @click="confirmRename">Přejmenovat</AppButton>
      </template>
    </AppDialog>

    <AppDialog
      v-model:open="remove.open.value"
      title="Smazat trénink?"
      :description="`Trénink „${remove.target.value?.name ?? ''}“ se nenávratně smaže. Dokončené tréninky v historii zůstanou.`"
    >
      <p v-if="remove.error.value" class="danger-text text-body-sm" role="alert">{{ remove.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="remove.busy.value" @click="remove.open.value = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remove.busy.value" @click="remove.confirm()">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.workout-resume {
  flex-flow: row wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-lg);
  border: 1px solid var(--color-primary-100);
  background: var(--color-pill);
  overflow-wrap: anywhere;
}

.workout-resume__label {
  color: var(--color-pill-text);
}

.workout-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.workout-link {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-sm);
  min-height: 48px;
  padding: var(--space-md) var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-black-800);
  text-decoration: none;
}

.workout-link:hover {
  background: var(--color-neutral-100);
}

.workout-link .app-icon {
  color: var(--color-neutral-strong);
  transform: rotate(-90deg);
}

.workout-grid {
  margin-top: var(--space-md);
  gap: var(--space-md);
}

.workout-grid > li {
  display: flex;
  min-width: 0;
}

@media (width < 380px) {
  .workout-link {
    padding-inline: var(--space-md);
  }
}
</style>
