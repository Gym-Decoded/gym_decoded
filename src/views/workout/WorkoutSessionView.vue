<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ExerciseLoadInput from '../../components/workout/ExerciseLoadInput.vue'
import { restLabel } from '../../components/workout/workout'
import CardioTracker from '../../components/workout/CardioTracker.vue'
import { useWorkoutOrder } from '../../components/workout/order'
import WorkoutPlayerControls from '../../components/workout/WorkoutPlayerControls.vue'
import WorkoutSessionOrder from '../../components/workout/WorkoutSessionOrder.vue'
import WorkoutSetEditDialog from '../../components/workout/WorkoutSetEditDialog.vue'
import WorkoutShare from '../../components/workout/WorkoutShare.vue'
import { STOPPED_CLOCK, cardioSummary, type CardioClock, type CardioResult } from '../../components/workout/cardio'
import { usePersistedRef, usePreviousPerformance, useRestTimer } from '../../components/workout/session'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage, isNetworkError } from '../../lib/errors'
import { formatDate, useNow } from '../../lib/dates'
import { clock, num, parseDecimal, plural } from '../../lib/format'
import { workoutShareMetrics, workoutShareStats } from '../../lib/workout-share'
import { writeUserItem } from '../../lib/storage'
import { recoveryLengthLabel } from '../../lib/recovery'
import {
  completeExercise,
  finishSession,
  getActiveSession,
  getSession,
  getWorkoutsOverview,
  logCardio,
  logSet,
  pauseSession,
  resumeSession,
  type CardioEntry,
  type SessionPayload,
  type SessionSet,
} from '../../lib/api/workouts'

const { userId } = useSession()

const session = useLoader(getActiveSession)
void session.reload()

const ticker = useNow(1000)
onMounted(ticker.start)
onBeforeUnmount(ticker.stop)

const s = computed(() => session.data.value)
const loadedAt = ref(Date.now())
watch(
  [() => s.value?.id, () => s.value?.status, () => s.value?.elapsed_seconds],
  () => (loadedAt.value = Date.now()),
)
const exercises = computed(() => s.value?.exercises ?? [])
const workoutProgress = computed(() => {
  let planned = 0
  let logged = 0
  for (const exercise of exercises.value) {
    if (exercise.kind === 'cardio') {
      planned += 1
      logged += Number(!!exercise.cardio)
    } else {
      planned += exercise.planned_sets
      logged += exercise.sets.filter((set) => set.set_number <= exercise.planned_sets).length
    }
  }
  return { planned, logged }
})
const order = useWorkoutOrder(exercises, () => s.value?.id)
const { steps, movable } = order
const firstOpenIndex = computed(() => {
  const i = steps.value.findIndex((step) => !step.done)
  return i === -1 ? steps.value.length : i
})
// Stepping back shows an earlier exercise; otherwise the first unfinished one is current (length = all done).
const viewIndex = ref<number | null>(null)
const currentIndex = computed(() => Math.min(viewIndex.value ?? firstOpenIndex.value, firstOpenIndex.value))
const currentStep = computed(() => steps.value[currentIndex.value])
const current = computed(() => currentStep.value?.exercise ?? null)
const currentSetNumber = computed(() => currentStep.value?.slot.setNumber)
const currentSets = computed(() => {
  const sets = current.value?.sets ?? []
  return currentSetNumber.value == null ? sets : sets.filter((set) => set.set_number === currentSetNumber.value)
})
const nextSetNumber = computed(() => currentSetNumber.value ?? (current.value?.sets.at(-1)?.set_number ?? 0) + 1)
const canLogSet = computed(() => current.value?.kind === 'strength' &&
  (currentSetNumber.value == null || (!currentStep.value?.done && !currentStep.value?.skipped && !currentSets.value.length)),
)
const canEditOrder = computed(() => current.value?.kind === 'strength' &&
  new Set(movable.value.map((step) => step.exercise.id)).size > 1,
)
const orderOpen = ref(false)
const elapsed = computed(() => {
  const base = s.value?.elapsed_seconds ?? 0
  return s.value?.status === 'in_progress' ? base + (ticker.now.value - loadedAt.value) / 1000 : base
})

const { remaining: restRemaining, start: startRest, skip: skipRest } = useRestTimer(() => s.value?.id, ticker.now)

const defaultLoad = 20
const load = ref<number | null>(defaultLoad)
const reps = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const pendingSet = ref<{ exerciseId: number; setNumber: number; load: number; reps: number } | null>(null)
const editingSet = ref<SessionSet | null>(null)

watch(() => currentStep.value?.key, () => { reps.value = '' })
watch(
  [() => currentStep.value?.key, () => current.value?.sets.length],
  () => {
    const sets = current.value?.sets ?? []
    const last = currentSetNumber.value == null ? sets.at(-1) : sets.reduce<SessionSet | undefined>(
      (latest, set) => !latest || set.id > latest.id ? set : latest,
      undefined,
    )
    if (last) load.value = last.load_kg
    else if (currentSetNumber.value != null) load.value = defaultLoad
  },
)

function applySetEdit(set: SessionSet | null) {
  const active = session.data.value
  if (!active || !set) return
  const exercise = active.exercises.find((ex) => ex.sets.some((entry) => entry.id === set.id))
  if (!exercise) return
  const sets = exercise.sets.map((entry) => entry.id === set.id ? set : entry)
  session.data.value = {
    ...active,
    exercises: active.exercises.map((ex) => ex === exercise ? { ...exercise, sets } : ex),
  }
}

async function act<T>(fn: () => Promise<T>): Promise<T | undefined> {
  busy.value = true
  error.value = null
  try {
    return await fn()
  } catch (e) {
    error.value = errorMessage(e)
    return undefined
  } finally {
    busy.value = false
  }
}

async function recordSet() {
  const ex = current.value
  const r = parseDecimal(reps.value)
  const l = load.value ?? 0
  if (!ex || !canLogSet.value || s.value?.status === 'paused' || busy.value || pendingSet.value) return
  if (r == null || !Number.isInteger(r) || r < 0 || r > 200) {
    error.value = 'Zadej počet opakování (celé číslo 0–200).'
    return
  }
  if (l < 0 || l > 1000) {
    error.value = 'Zátěž musí být 0–1000 kg.'
    return
  }
  pendingSet.value = { exerciseId: ex.id, setNumber: nextSetNumber.value, load: l, reps: r }
  await sendPendingSet()
}

async function sendPendingSet() {
  const p = pendingSet.value
  if (!p) return
  busy.value = true
  error.value = null
  try {
    await logSet(p.exerciseId, p.setNumber, p.load, p.reps)
    pendingSet.value = null
    reps.value = ''
    const ex = s.value?.exercises.find((e) => e.id === p.exerciseId)
    await session.reload()
    if (ex && ex.rest_seconds > 0) startRest(ex.rest_seconds)
    if (steps.value.some((step) => step.exercise.id === p.exerciseId && step.slot.setNumber === p.setNumber)) {
      viewIndex.value = null
      await completeSplitIfReady(p.exerciseId)
    }
  } catch (e) {
    // The set number keeps logging idempotent. Exercise completion can be retried with Další.
    error.value = pendingSet.value
      ? isNetworkError(e) ? 'Sérii se nepodařilo uložit kvůli připojení.' : errorMessage(e)
      : 'Série je uložená. Dokončení cviku můžeš zopakovat tlačítkem Další cvik.'
  } finally {
    busy.value = false
  }
}

async function clearPendingSet() {
  busy.value = true
  await session.reload()
  pendingSet.value = null
  reps.value = ''
  error.value = null
  busy.value = false
}

async function completeSplitIfReady(id: number) {
  const exercise = exercises.value.find((entry) => entry.id === id)
  if (!exercise || !order.readyToComplete(exercise)) return
  const { completed_at, skipped } = await completeExercise(id, exercise.sets.length === 0)
  const active = s.value
  if (active) {
    session.data.value = {
      ...active,
      exercises: active.exercises.map((entry) => entry.id === id ? { ...entry, completed_at, skipped } : entry),
    }
  }
}

function goPrevious() {
  if (currentIndex.value > 0) viewIndex.value = currentIndex.value - 1
}

async function goNext() {
  const ex = current.value
  const step = currentStep.value
  const index = currentIndex.value
  if (!ex || !step || busy.value || pendingSet.value) return
  const reviewing = index < firstOpenIndex.value
  if (step.slot.setNumber != null) {
    if (!step.done) {
      if (!currentSets.value.length && !step.skipped) order.skip(step)
      await act(() => completeSplitIfReady(ex.id))
      if (error.value) return
      skipRest()
    }
    viewIndex.value = reviewing && index + 1 < firstOpenIndex.value ? index + 1 : null
    return
  }
  const logged = ex.kind === 'cardio' ? !!ex.cardio : ex.sets.length > 0
  // Moving on finishes the exercise; without anything logged it counts as skipped.
  if (!ex.completed_at || (ex.skipped && logged)) {
    await act(() => completeExercise(ex.id, !logged))
    if (error.value) return
    skipRest()
    if (ex.kind === 'cardio') clearCardioClock(ex.id)
    await session.reload()
  }
  const next = index + 1
  viewIndex.value = next < firstOpenIndex.value ? next : null
}

const { previous, previousSet } = usePreviousPerformance(current, exercises, nextSetNumber)

function cardioText(c: CardioEntry): string {
  const parts = [clock(c.duration_seconds)]
  if (c.speed_kmh != null) parts.push(`${num(c.speed_kmh)} km/h`)
  if (c.incline_pct != null) parts.push(`sklon ${num(c.incline_pct)} %`)
  if (c.level != null) parts.push(`úroveň ${c.level}`)
  if (c.distance_km != null) parts.push(`${num(c.distance_km, 2)} km`)
  return parts.join(' · ')
}

// Cardio: the stopwatch survives reloads in user storage, keyed by the session exercise.
const cardioKey = (id: number) => `cardio-${id}`
const cardioClock = usePersistedRef<CardioClock>(
  () => (current.value?.kind === 'cardio' ? cardioKey(current.value.id) : null),
  () => ({ ...STOPPED_CLOCK }),
)

function clearCardioClock(id: number) {
  writeUserItem(userId.value ?? undefined, cardioKey(id), null)
}

async function saveCardio(result: CardioResult) {
  const ex = current.value
  if (!ex) return
  const saved = await act(() => logCardio(ex.id, result))
  if (!saved) return
  clearCardioClock(ex.id)
  await session.reload()
}

async function togglePause() {
  if (!s.value) return
  const next = await act(() => (s.value!.status === 'paused' ? resumeSession(s.value!.id) : pauseSession(s.value!.id)))
  if (next) session.data.value = next
}

const confirmOpen = ref(false)
const finished = ref<SessionPayload | null>(null)
const recoveryText = ref('')

async function end() {
  const id = s.value?.id
  if (!id) return
  busy.value = true
  error.value = null
  try {
    finished.value = await finishSession(id, false)
  } catch (e) {
    // A retried finish of an already finished session is treated as success (idempotent).
    const after = await getSession(id).catch(() => null)
    if (after && (after.status === 'completed' || after.status === 'aborted')) finished.value = after
    else error.value = errorMessage(e)
  } finally {
    busy.value = false
    confirmOpen.value = false
  }
  if (finished.value) {
    order.clear()
    skipRest()
    const overview = await getWorkoutsOverview().catch(() => [])
    const o = overview.find((w) => w.workout_id === finished.value?.workout_id)
    recoveryText.value =
      finished.value.status === 'completed' && o ? `Odpočet regenerace: ${recoveryLengthLabel(o.recovery_hours)}.` : ''
  }
}

const incomplete = computed(() => (s.value?.exercises ?? []).filter((e) => !e.completed_at).length)

const finishedMetrics = computed(() => {
  const result = finished.value
  if (!result) return []
  const metrics = workoutShareMetrics(workoutShareStats(result))
  if (result.energy_kcal && !metrics.some(({ label }) => label === 'Odhad energie')) {
    metrics.push({ label: 'Odhad energie', value: `${num(result.energy_kcal, 0)} kcal` })
  }
  return metrics
})
</script>

<template>
  <div class="stack">
    <PageHeader class="session-header" :title="finished ? 'Výsledek tréninku' : 'Průběh tréninku'" back="/trenink" back-label="Tréninky" />

    <section v-if="finished" class="card session-finish">
      <header class="session-finish__header">
        <span v-if="finished.status === 'completed'" class="session-finish__check">
          <AppIcon name="check-thin" :width="24" />
        </span>
        <div class="stack-sm">
          <p class="text-body-xs-semibold" role="status">{{ finished.status === 'completed' ? 'Trénink dokončen' : 'Trénink ukončen předčasně' }}</p>
          <h2 class="text-heading-sm-m">{{ finished.name }}</h2>
        </div>
      </header>
      <dl class="session-finish__stats">
        <div v-for="metric in finishedMetrics" :key="metric.label">
          <dt class="muted text-body-xs">{{ metric.label }}</dt>
          <dd class="text-body-md-semibold">{{ metric.value }}</dd>
        </div>
      </dl>
      <p v-if="recoveryText" class="muted text-body-sm">{{ recoveryText }}</p>
      <p v-else-if="finished.status === 'aborted'" class="muted text-body-sm">Předčasně ukončený trénink nespouští odpočet regenerace.</p>
      <div class="session-finish__actions" :class="{ 'session-finish__actions--complete': finished.status === 'completed' }">
        <WorkoutShare v-if="finished.status === 'completed'" :session="finished" compact />
        <AppButton :variant="finished.status === 'completed' ? 'secondary' : 'primary'" :to="`/trenink/historie/${finished.id}`" aria-label="Zobrazit detail tréninku">Detail</AppButton>
        <AppButton variant="secondary" to="/trenink" aria-label="Zpět na tréninky">Tréninky</AppButton>
      </div>
    </section>

    <PageState
      v-else
      :loading="session.loading.value && !s"
      :error="session.error.value"
      :empty="!session.loading.value && !session.error.value && !s"
      empty-title="Žádný rozpracovaný trénink"
      empty-text="Spusť trénink z přehledu sestavy."
      @retry="session.reload"
    >
      <template #empty><AppButton to="/trenink">Vybrat trénink</AppButton></template>
      <template v-if="s">
        <section class="card session-summary" aria-labelledby="session-name">
          <div class="session-summary__header">
            <div class="stack-sm">
              <span class="badge" :class="s.status === 'paused' ? 'badge--almost' : 'badge--ready'">{{ s.status === 'paused' ? 'Pozastaveno' : 'Probíhá' }}</span>
              <h2 id="session-name" class="text-body-lg-semibold">{{ s.name }}</h2>
            </div>
            <div class="session-summary__clock">
              <p class="muted text-body-xs">Čas tréninku</p>
              <p class="text-heading-sm-m session-time">{{ clock(elapsed) }}</p>
            </div>
          </div>
          <progress
            v-if="workoutProgress.planned"
            class="session-progress"
            :max="workoutProgress.planned"
            :value="workoutProgress.logged"
            aria-label="Průběh tréninku"
          />
        </section>

        <section class="card session-current" :aria-labelledby="current ? 'current-title' : undefined">
          <template v-if="current">
            <header class="session-exercise">
              <p class="muted text-body-xs-semibold">{{ steps.length > exercises.length ? 'Blok' : 'Cvik' }} {{ currentIndex + 1 }} z {{ steps.length }}<template v-if="current.kind === 'cardio'"> · kardio</template></p>
              <h2 id="current-title" class="text-heading-sm-m">{{ current.name }}</h2>
              <p v-if="current.kind === 'cardio'" class="muted text-body-sm">Plán: {{ cardioSummary({ ...current, cardio_mode: current.cardio_mode ?? 'stopwatch' }) }}</p>
              <p v-else-if="currentSetNumber != null" class="muted text-body-sm">Série {{ currentSetNumber }} · pauza {{ restLabel(current.rest_seconds) }}</p>
              <p v-else class="muted text-body-sm">Plán: {{ current.planned_sets }} sérií · pauza {{ restLabel(current.rest_seconds) }}</p>
            </header>
          </template>
          <p v-else class="text-body-md-semibold">Všechny cviky jsou hotové.</p>

          <div v-if="restRemaining > 0" class="session-rest">
            <div class="session-rest__clock">
              <p class="text-body-sm-semibold">Pauza</p>
              <p class="text-body-lg-semibold session-time" role="timer">{{ clock(restRemaining) }}</p>
            </div>
            <AppButton variant="text" @click="skipRest">Přeskočit pauzu</AppButton>
          </div>

          <template v-if="current">
            <div v-if="current.exercise_id != null" class="previous text-body-sm">
              <p v-if="previous === null" class="muted">Tento cvik děláš poprvé.</p>
              <p v-else-if="current.kind === 'cardio' && previous?.cardio">
                Minule ({{ formatDate(previous.performed_on) }}): <strong>{{ cardioText(previous.cardio) }}</strong>
              </p>
              <p v-else-if="previous && previousSet">
                Minule ({{ formatDate(previous.performed_on) }}), série {{ nextSetNumber }}:
                <strong>{{ num(previousSet.load_kg) }} kg × {{ previousSet.reps }}</strong>
              </p>
              <p v-else-if="previous && current.kind !== 'cardio'" class="muted">
                Minule ({{ formatDate(previous.performed_on) }}) jsi dal jen {{ previous.sets.length }}
                {{ plural(previous.sets.length, 'sérii', 'série', 'sérií') }}.
              </p>
              <RouterLink class="previous__link" :to="`/statistiky/cviky/${current.exercise_id}`">Statistiky cviku</RouterLink>
            </div>
            <CardioTracker
              v-if="current.kind === 'cardio'"
              :key="current.id"
              v-model:clock="cardioClock"
              :name="current.name"
              :mode="current.cardio_mode ?? 'stopwatch'"
              :target-seconds="current.target_duration_seconds"
              :target-speed-kmh="current.target_speed_kmh"
              :target-incline-pct="current.target_incline_pct"
              :target-level="current.target_level"
              :disabled="s.status === 'paused'"
              :busy="busy"
              @save="saveCardio"
            />
            <template v-else>
              <ul v-if="currentSets.length || (pendingSet && pendingSet.exerciseId === current.id)" class="list-reset session-sets" aria-label="Zapsané série">
                <li v-for="set in currentSets" :key="set.id" class="session-set text-body-sm">
                  <span class="muted">Série {{ set.set_number }}</span>
                  <strong class="session-time">{{ num(set.load_kg, 2) }} kg × {{ set.reps }}</strong>
                  <button
                    type="button"
                    class="chip text-body-xs-semibold"
                    :aria-label="`Opravit sérii ${set.set_number}`"
                    :disabled="busy || session.loading.value"
                    @click="editingSet = set"
                  >
                    Opravit
                  </button>
                </li>
                <li v-if="pendingSet && pendingSet.exerciseId === current.id" class="list-row text-body-sm danger-text">
                  <span>Série {{ pendingSet.setNumber }} – neuloženo</span>
                  <div class="row">
                    <button type="button" class="link-button" :disabled="busy" @click="clearPendingSet">Zrušit opakování</button>
                    <button type="button" class="link-button" :disabled="busy" @click="sendPendingSet">Zkusit znovu</button>
                  </div>
                </li>
              </ul>
              <form v-if="canLogSet" class="session-entry" novalidate @submit.prevent="recordSet">
                <div class="session-entry__fields">
                  <ExerciseLoadInput v-model="load" label="Zátěž" unit="kg" :step="2.5" :min="0" />
                  <AppField v-model="reps" label="Skutečná opakování" inputmode="numeric" />
                </div>
                <AppButton type="submit" block :busy="busy" :disabled="s.status === 'paused' || !!pendingSet">
                  Zapsat sérii {{ nextSetNumber }}
                </AppButton>
                <p class="muted text-body-xs">Vlastní váha: zadej zátěž 0 kg (e1RM se pro takovou sérii nepočítá).</p>
              </form>
            </template>
          </template>

          <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
        </section>

        <section class="card session-navigation" aria-labelledby="session-navigation-title">
          <WorkoutPlayerControls
            :paused="s.status === 'paused'"
            :can-previous="currentIndex > 0 && !pendingSet"
            :can-next="!!current && !pendingSet"
            :busy="busy"
            @previous="goPrevious"
            @toggle="togglePause"
            @next="goNext"
          />
          <div class="session-actions">
            <AppButton :variant="current ? 'secondary' : 'primary'" :disabled="busy" @click="confirmOpen = true">Dokončit trénink</AppButton>
            <AppButton v-if="canEditOrder" variant="secondary" :disabled="busy || session.loading.value || !!pendingSet" @click="orderOpen = true">Upravit pořadí</AppButton>
          </div>
          <h2 id="session-navigation-title" class="text-body-md-semibold session-navigation__header">Cviky v tréninku</h2>
          <ol class="list-reset session-queue" aria-label="Postup cviků">
            <li v-for="(step, i) in steps" :key="step.key" class="session-queue__row" :aria-current="i === currentIndex ? 'step' : undefined">
              <span class="session-queue__number text-body-xs-semibold" aria-hidden="true">{{ i + 1 }}</span>
              <span class="session-queue__name text-body-sm-semibold">
                {{ step.exercise.name }}<template v-if="step.slot.setNumber != null"> · série {{ step.slot.setNumber }}</template>
              </span>
              <span v-if="step.skipped" class="muted text-body-xs">Přeskočeno</span>
              <span v-else-if="step.done" class="muted text-body-xs">Hotovo</span>
            </li>
          </ol>
        </section>
      </template>
    </PageState>

    <WorkoutSetEditDialog v-model="editingSet" v-model:busy="busy" @changed="applySetEdit" />

    <WorkoutSessionOrder
      v-model:open="orderOpen"
      :steps="movable"
      @move="(step, direction) => { order.move(step, direction); viewIndex = null }"
      @split="(step) => { order.split(step); viewIndex = null }"
    />

    <AppDialog
      v-model:open="confirmOpen"
      title="Dokončit trénink?"
      :description="
        incomplete > 0
          ? `Zbývá ${incomplete} nedokončených cviků. Trénink se uloží jako dokončený s tím, co máš zapsané.`
          : 'Trénink se uloží do historie a spustí se odpočet regenerace.'
      "
    >
      <template #actions>
        <AppButton variant="secondary" @click="confirmOpen = false">Zpět</AppButton>
        <AppButton :busy="busy" @click="end">Dokončit</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.session-finish {
  gap: var(--space-lg);
  overflow: hidden;
}

.session-finish__header {
  display: flex;
  align-items: center;
  gap: var(--space-md) var(--space-lg);
  margin: calc(-1 * var(--space-lg)) calc(-1 * var(--space-lg)) 0;
  padding: var(--space-xl) var(--space-lg);
  background: linear-gradient(120deg, var(--color-pill), var(--color-surface));
  color: var(--color-pill-text);
  overflow-wrap: anywhere;
}

.session-finish__check {
  display: grid;
  flex: 0 0 44px;
  height: 44px;
  place-items: center;
  border-radius: var(--radius-full);
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}

.session-finish__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.25rem), 1fr));
  gap: var(--space-md);
  margin: 0;
}

.session-finish__stats > div {
  display: grid;
  align-content: start;
  gap: var(--space-sm);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.session-finish__stats dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

@media (width <= 460px) {
  .session-finish__stats:has(> :nth-child(4)) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.session-finish__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.session-finish__actions--complete {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.session-finish__actions :deep(.app-button) {
  padding-inline: var(--space-sm);
  white-space: normal;
  text-align: center;
}

.session-header {
  margin-bottom: 0;
}

.session-header :deep(.page-header__back) {
  color: var(--color-primary-700);
}

.session-summary,
.session-current {
  gap: var(--space-lg);
}

.session-summary {
  gap: var(--space-md);
}

.session-summary__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--space-lg);
  overflow-wrap: anywhere;
}

.session-summary__header .badge {
  align-self: flex-start;
}

.session-summary__clock {
  flex-shrink: 0;
  text-align: end;
}

.session-time {
  font-variant-numeric: tabular-nums;
}

.session-progress {
  appearance: none;
  display: block;
  width: 100%;
  height: var(--space-md);
  overflow: hidden;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--color-ring-track);
}

.session-progress::-webkit-progress-bar {
  background: transparent;
}

.session-progress::-webkit-progress-value {
  border-radius: var(--radius-full);
  background: var(--color-primary-main);
}

.session-progress::-moz-progress-bar {
  border-radius: var(--radius-full);
  background: var(--color-primary-main);
}

.session-exercise {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  overflow-wrap: anywhere;
}

.session-rest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm) var(--space-md);
  padding: var(--space-sm) var(--space-md) var(--space-sm) var(--space-lg);
  border-radius: var(--radius-md);
  background: var(--color-pill);
  color: var(--color-pill-text);
}

.session-rest__clock {
  display: flex;
  align-items: baseline;
  gap: var(--space-md);
}

.session-sets {
  overflow: hidden;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
}

.session-set {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) auto;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-sm) var(--space-md);
  overflow-wrap: anywhere;
}

.session-set + .session-set {
  border-top: 1px solid var(--color-divider);
}

.session-sets .list-row {
  padding-inline: var(--space-md);
}

.session-set .chip {
  min-height: 44px;
  padding-inline: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-pill-text);
}

.session-entry {
  display: grid;
  gap: var(--space-md);
}

.session-entry__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: end;
  gap: var(--space-md);
}

.previous {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-sm) var(--space-md);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.previous__link {
  color: var(--color-pill-text);
  font-weight: var(--font-weight-medium);
  text-underline-offset: 3px;
}

.session-navigation__header {
  padding-top: var(--space-md);
  border-top: 1px solid var(--color-divider);
}

.session-rest :deep(.app-button) {
  color: var(--color-pill-text);
}

.session-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
}

.session-actions :deep(.app-button) {
  padding-inline: var(--space-md);
  text-align: center;
  white-space: normal;
}

.session-queue {
  display: grid;
  gap: var(--space-sm);
}

.session-queue__row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-height: 44px;
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-md);
}

.session-queue__row[aria-current='step'] {
  background: var(--color-pill);
  color: var(--color-pill-text);
}

.session-queue__number {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: var(--space-xl);
  height: var(--space-xl);
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
}

.session-queue__row[aria-current='step'] .session-queue__number {
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}

.session-queue__name {
  flex: 1;
  overflow-wrap: anywhere;
}
</style>
