<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import WorkoutCard from '../../components/workout/WorkoutCard.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useLoader } from '../../lib/mutation'
import { useNow } from '../../lib/dates'
import { duration, num } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { recoveryInfo, recoveryLengthLabel, sortByReadiness } from '../../lib/recovery'
import { getActiveSession, getWorkoutsOverview, setWorkoutFavorite, type WorkoutOverview } from '../../lib/api/workouts'

const router = useRouter()
const overview = useLoader(getWorkoutsOverview)
const active = useLoader(getActiveSession)
void overview.reload()
void active.reload()

const clock = useNow(60_000)
onMounted(clock.start)
onBeforeUnmount(clock.stop)

const sorted = computed(() => sortByReadiness(overview.data.value ?? [], clock.now.value))
const favoriteError = ref<string | null>(null)

// The overview is a shallow ref, so the row is replaced (not mutated) for the star to re-render at once.
function setFavoriteLocally(workoutId: number, value: boolean) {
  const rows = overview.data.value
  if (rows) overview.data.value = rows.map((r) => (r.workout_id === workoutId ? { ...r, is_favorite: value } : r))
}

async function toggleFavorite(w: WorkoutOverview, value: boolean) {
  favoriteError.value = null
  setFavoriteLocally(w.workout_id, value)
  try {
    await setWorkoutFavorite(w.workout_id, value)
  } catch (e) {
    setFavoriteLocally(w.workout_id, !value)
    favoriteError.value = errorMessage(e)
  }
}

function recoveryText(w: WorkoutOverview) {
  const info = recoveryInfo(w.ready_at, clock.now.value)
  return w.last_completed_at ? `${info.label} · odpočet ${recoveryLengthLabel(w.recovery_hours)}` : 'Připraveno'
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
            @update:favorite="toggleFavorite(w, $event)"
            @open="router.push(`/trenink/${w.workout_id}`)"
            @overview="router.push(`/trenink/${w.workout_id}`)"
            @edit="router.push(`/trenink/${w.workout_id}/upravit`)"
          />
        </li>
      </ul>
    </PageState>

    <div class="form-actions">
      <AppButton variant="secondary" to="/trenink/historie">Historie tréninků</AppButton>
      <AppButton variant="secondary" to="/trenink/cviky">Moje cviky</AppButton>
    </div>
  </div>
</template>
