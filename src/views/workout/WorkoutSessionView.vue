<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ExerciseLoadInput from '../../components/workout/ExerciseLoadInput.vue'
import CardioTracker from '../../components/workout/CardioTracker.vue'
import { STOPPED_CLOCK, cardioSummary, type CardioClock, type CardioResult } from '../../components/workout/cardio'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage, isNetworkError } from '../../lib/errors'
import { useNow } from '../../lib/dates'
import { clock, duration, num, parseDecimal } from '../../lib/format'
import { readUserItem, writeUserItem } from '../../lib/storage'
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
  type SessionExercise,
  type SessionPayload,
} from '../../lib/api/workouts'

const { userId } = useSession()

const session = useLoader(getActiveSession)
void session.reload()
const loadedAt = ref(Date.now())
watch(() => session.data.value, () => (loadedAt.value = Date.now()))

const ticker = useNow(1000)
onMounted(ticker.start)
onBeforeUnmount(ticker.stop)

const s = computed(() => session.data.value)
const current = computed<SessionExercise | null>(() => s.value?.exercises.find((e) => !e.completed_at) ?? null)
const currentIndex = computed(() => (s.value && current.value ? s.value.exercises.indexOf(current.value) : -1))
const elapsed = computed(() => {
  const base = s.value?.elapsed_seconds ?? 0
  return s.value?.status === 'in_progress' ? base + (ticker.now.value - loadedAt.value) / 1000 : base
})

// Rest timer: stored as an absolute end time so sleeping devices and reloads show the right remaining time.
const restKey = computed(() => (s.value ? `rest-${s.value.id}` : ''))
const restEndsAt = ref<number | null>(null)
watch(restKey, (key) => (restEndsAt.value = key ? readUserItem<number>(userId.value ?? undefined, key) : null), { immediate: true })
const restRemaining = computed(() => (restEndsAt.value ? Math.max(0, (restEndsAt.value - ticker.now.value) / 1000) : 0))
watch(restRemaining, (left, before) => {
  if (before > 0 && left === 0) {
    restEndsAt.value = null
    writeUserItem(userId.value ?? undefined, restKey.value, null)
    navigator.vibrate?.(200)
  }
})

function startRest(seconds: number) {
  restEndsAt.value = Date.now() + seconds * 1000
  writeUserItem(userId.value ?? undefined, restKey.value, restEndsAt.value)
}

function skipRest() {
  restEndsAt.value = null
  writeUserItem(userId.value ?? undefined, restKey.value, null)
}

const load = ref<number | null>(20)
const reps = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const pendingSet = ref<{ exerciseId: number; setNumber: number; load: number; reps: number } | null>(null)

watch(current, (ex) => {
  const last = ex?.sets[ex.sets.length - 1]
  if (last) load.value = last.load_kg
})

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
  if (!ex) return
  if (r == null || !Number.isInteger(r) || r < 0 || r > 200) {
    error.value = 'Zadej počet opakování (celé číslo 0–200).'
    return
  }
  if (l < 0 || l > 1000) {
    error.value = 'Zátěž musí být 0–1000 kg.'
    return
  }
  const setNumber = (ex.sets[ex.sets.length - 1]?.set_number ?? 0) + 1
  pendingSet.value = { exerciseId: ex.id, setNumber, load: l, reps: r }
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
  } catch (e) {
    // The set number keeps the retry idempotent; the value stays visible as "neuloženo".
    error.value = isNetworkError(e) ? 'Sérii se nepodařilo uložit kvůli připojení.' : errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function finishExercise(skipped: boolean) {
  const ex = current.value
  if (!ex) return
  await act(() => completeExercise(ex.id, skipped))
  skipRest()
  if (ex.kind === 'cardio') clearCardioClock(ex.id)
  await session.reload()
}

// Cardio: the stopwatch survives reloads in user storage, keyed by the session exercise.
const cardioKey = (id: number) => `cardio-${id}`
const cardioClock = ref<CardioClock>({ ...STOPPED_CLOCK })
watch(
  () => (current.value?.kind === 'cardio' ? current.value.id : null),
  (id) => {
    cardioClock.value = id ? (readUserItem<CardioClock>(userId.value ?? undefined, cardioKey(id)) ?? { ...STOPPED_CLOCK }) : { ...STOPPED_CLOCK }
  },
  { immediate: true },
)
watch(cardioClock, (value) => {
  const ex = current.value
  if (ex?.kind === 'cardio') writeUserItem(userId.value ?? undefined, cardioKey(ex.id), value)
})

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

const confirm = ref<'finish' | 'abort' | null>(null)
const confirmOpen = computed({ get: () => confirm.value !== null, set: (v) => { if (!v) confirm.value = null } })
const finished = ref<SessionPayload | null>(null)
const recoveryText = ref('')

async function end(aborted: boolean) {
  const id = s.value?.id
  if (!id) return
  busy.value = true
  error.value = null
  try {
    finished.value = await finishSession(id, aborted)
  } catch (e) {
    // A retried finish of an already finished session is treated as success (idempotent).
    const after = await getSession(id).catch(() => null)
    if (after && (after.status === 'completed' || after.status === 'aborted')) finished.value = after
    else error.value = errorMessage(e)
  } finally {
    busy.value = false
    confirm.value = null
  }
  if (finished.value) {
    skipRest()
    const overview = await getWorkoutsOverview().catch(() => [])
    const o = overview.find((w) => w.workout_id === finished.value?.workout_id)
    recoveryText.value =
      finished.value.status === 'completed' && o ? `Odpočet regenerace: ${recoveryLengthLabel(o.recovery_hours)}.` : ''
  }
}

const incomplete = computed(() => (s.value?.exercises ?? []).filter((e) => !e.completed_at).length)

function finishedSummary(p: SessionPayload): string {
  const sets = p.exercises.reduce((n, e) => n + e.sets.length, 0)
  const cardioSeconds = p.exercises.reduce((n, e) => n + (e.cardio?.duration_seconds ?? 0), 0)
  const parts = [`Délka ${duration(p.duration_seconds)}`]
  if (sets || !cardioSeconds) parts.push(`${sets} sérií`)
  if (cardioSeconds) parts.push(`kardio ${duration(cardioSeconds)}`)
  if (p.energy_kcal) parts.push(`~${num(p.energy_kcal, 0)} kcal`)
  return parts.join(' · ')
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Průběh tréninku" back="/trenink" back-label="Tréninky" />

    <section v-if="finished" class="card" role="status">
      <h2 class="text-body-lg-semibold">{{ finished.status === 'completed' ? 'Trénink dokončen' : 'Trénink ukončen předčasně' }}</h2>
      <p class="text-body-sm">{{ finishedSummary(finished) }}</p>
      <p v-if="recoveryText" class="text-body-sm">{{ recoveryText }}</p>
      <p v-else-if="finished.status === 'aborted'" class="muted text-body-sm">Předčasně ukončený trénink nespouští odpočet regenerace.</p>
      <div class="form-actions">
        <AppButton :to="`/trenink/historie/${finished.id}`">Zobrazit detail</AppButton>
        <AppButton variant="secondary" to="/trenink">Zpět na tréninky</AppButton>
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
        <section class="card">
          <div class="row-between">
            <h2 class="text-body-lg-semibold">{{ s.name }}</h2>
            <span class="badge" :class="s.status === 'paused' ? 'badge--almost' : 'badge--ready'">{{ s.status === 'paused' ? 'Pozastaveno' : 'Probíhá' }}</span>
          </div>
          <p class="text-body-sm" aria-live="off">Čas tréninku {{ clock(elapsed) }}</p>
          <ol class="list-reset row" aria-label="Postup cviků">
            <li v-for="(e, i) in s.exercises" :key="e.id" class="badge" :class="{ 'badge--ready': e.completed_at && !e.skipped }">
              {{ i + 1 }}. {{ e.name }}<template v-if="e.skipped"> (přeskočeno)</template>
            </li>
          </ol>
        </section>

        <section v-if="restRemaining > 0" class="card rest" aria-live="polite">
          <p class="text-body-sm-semibold">Pauza</p>
          <p class="rest__time" role="timer">{{ clock(restRemaining) }}</p>
          <AppButton variant="secondary" @click="skipRest">Přeskočit pauzu</AppButton>
        </section>

        <section v-if="current && current.kind === 'cardio'" class="card" aria-labelledby="current-title">
          <p class="muted text-body-xs">Cvik {{ currentIndex + 1 }} z {{ s.exercises.length }} · kardio</p>
          <h2 id="current-title" class="text-heading-xs-m">{{ current.name }}</h2>
          <p class="text-body-sm">Plán: {{ cardioSummary({ ...current, cardio_mode: current.cardio_mode ?? 'stopwatch' }) }}</p>
          <CardioTracker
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
            @skip="finishExercise(true)"
          />
        </section>
        <section v-else-if="current" class="card" aria-labelledby="current-title">
          <p class="muted text-body-xs">Cvik {{ currentIndex + 1 }} z {{ s.exercises.length }}</p>
          <h2 id="current-title" class="text-heading-xs-m">{{ current.name }}</h2>
          <p class="text-body-sm">Plán: {{ current.planned_sets }} sérií · pauza {{ current.rest_seconds }} s</p>
          <ul class="list-reset">
            <li v-for="set in current.sets" :key="set.id" class="list-row text-body-sm">
              <span>Série {{ set.set_number }}</span>
              <span>{{ num(set.load_kg) }} kg × {{ set.reps }}</span>
            </li>
            <li v-if="pendingSet && pendingSet.exerciseId === current.id" class="list-row text-body-sm danger-text">
              <span>Série {{ pendingSet.setNumber }} – neuloženo</span>
              <button type="button" class="link-button" :disabled="busy" @click="sendPendingSet">Zkusit znovu</button>
            </li>
          </ul>
          <div class="grid-2">
            <ExerciseLoadInput v-model="load" label="Zátěž" unit="kg" :step="2.5" :min="0" />
            <AppField v-model="reps" label="Skutečná opakování" inputmode="numeric" />
          </div>
          <p class="muted text-body-xs">Vlastní váha: zadej zátěž 0 kg (e1RM se pro takovou sérii nepočítá).</p>
          <div class="form-actions">
            <AppButton :busy="busy" :disabled="s.status === 'paused'" @click="recordSet">Zapsat sérii {{ current.sets.length + 1 }}</AppButton>
            <AppButton variant="secondary" :disabled="busy" @click="finishExercise(false)">Dokončit cvik</AppButton>
            <AppButton variant="text" :disabled="busy" @click="finishExercise(true)">Přeskočit cvik</AppButton>
          </div>
        </section>
        <section v-else class="card">
          <p class="text-body-md-semibold">Všechny cviky jsou hotové.</p>
        </section>

        <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>

        <div class="form-actions">
          <AppButton variant="secondary" :disabled="busy" @click="togglePause">{{ s.status === 'paused' ? 'Pokračovat' : 'Pozastavit' }}</AppButton>
          <AppButton :disabled="busy" @click="confirm = 'finish'">Dokončit trénink</AppButton>
          <AppButton variant="text" :disabled="busy" @click="confirm = 'abort'">Ukončit předčasně</AppButton>
        </div>
      </template>
    </PageState>

    <AppDialog
      v-model:open="confirmOpen"
      :title="confirm === 'abort' ? 'Ukončit trénink předčasně?' : 'Dokončit trénink?'"
      :description="
        confirm === 'abort'
          ? 'Zapsané série zůstanou v historii, ale odpočet regenerace se nespustí.'
          : incomplete > 0
            ? `Zbývá ${incomplete} nedokončených cviků. Trénink se uloží jako dokončený s tím, co máš zapsané.`
            : 'Trénink se uloží do historie a spustí se odpočet regenerace.'
      "
    >
      <template #actions>
        <AppButton variant="secondary" @click="confirm = null">Zpět</AppButton>
        <AppButton :variant="confirm === 'abort' ? 'danger' : 'primary'" :busy="busy" @click="end(confirm === 'abort')">
          {{ confirm === 'abort' ? 'Ukončit' : 'Dokončit' }}
        </AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.rest {
  align-items: center;
  text-align: center;
}

.rest__time {
  font-size: 48px;
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
}
</style>
