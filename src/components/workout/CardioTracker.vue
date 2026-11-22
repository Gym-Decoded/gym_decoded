<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppField from '../app/AppField.vue'
import { useNow } from '../../lib/dates'
import { clock } from '../../lib/format'
import {
  CARDIO_LIMITS,
  CARDIO_MODE_LABELS,
  STOPPED_CLOCK,
  clockElapsedMs,
  formatOptional,
  parseOptional,
  pauseClock,
  type CardioClock,
  type CardioMode,
  type CardioResult,
} from './cardio'

const props = withDefaults(
  defineProps<{
    name: string
    mode?: CardioMode
    /** Countdown length for the timer (and the goal shown with the stopwatch). */
    targetSeconds?: number | null
    targetSpeedKmh?: number | null
    targetInclinePct?: number | null
    targetLevel?: number | null
    /** The whole workout is paused: the clock cannot run. */
    disabled?: boolean
    busy?: boolean
  }>(),
  { mode: 'stopwatch', targetSeconds: null, targetSpeedKmh: null, targetInclinePct: null, targetLevel: null, disabled: false, busy: false },
)

const state = defineModel<CardioClock>('clock', { default: () => ({ ...STOPPED_CLOCK }) })
const emit = defineEmits<{ save: [result: CardioResult]; skip: [] }>()

const ticker = useNow(250)
onMounted(ticker.start)
onBeforeUnmount(ticker.stop)

// Before the first start the measurement and its length can still be chosen; then they are kept with the clock.
const chosenMode = ref<CardioMode>(props.mode)
const durationText = ref(props.targetSeconds ? String(Math.round(props.targetSeconds / 60)) : '')
const parsedDuration = computed(() => parseOptional(durationText.value, CARDIO_LIMITS.durationMinutes, true))
const elapsedMs = computed(() => clockElapsedMs(state.value, ticker.now.value))
const started = computed(() => elapsedMs.value > 0 || state.value.runningSince != null)
const mode = computed<CardioMode>(() => state.value.mode ?? chosenMode.value)
const target = computed<number | null>(() =>
  state.value.targetSeconds !== undefined ? state.value.targetSeconds : parsedDuration.value ? parsedDuration.value * 60 : null,
)

const isTimer = computed(() => mode.value === 'timer')
const elapsed = computed(() => elapsedMs.value / 1000)
const running = computed(() => state.value.runningSince != null)
const timeUp = computed(() => isTimer.value && !!target.value && elapsed.value >= target.value)
const shown = computed(() => (isTimer.value && target.value ? Math.max(0, target.value - elapsed.value) : Math.floor(elapsed.value)))
const progress = computed(() => (target.value ? Math.min(1, elapsed.value / target.value) : null))
const durationError = computed(() =>
  parsedDuration.value === undefined ? 'Zadej 1–360 min.' : isTimer.value && !target.value && !started.value ? 'Zadej dobu, kterou má časovač odpočítat.' : null,
)

// The countdown stops by itself at zero and keeps exactly the target time.
watch(timeUp, (up) => {
  if (up && running.value) {
    state.value = { ...state.value, accumulatedMs: target.value! * 1000, runningSince: null }
    navigator.vibrate?.([200, 100, 200])
  }
})

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled && running.value) state.value = pauseClock(state.value, Date.now())
  },
)

const canStart = computed(() => !props.disabled && !timeUp.value && (!isTimer.value || !!target.value) && parsedDuration.value !== undefined)

function start() {
  if (!canStart.value) return
  state.value = { ...state.value, mode: mode.value, targetSeconds: target.value, runningSince: Date.now() }
}

function pause() {
  state.value = pauseClock(state.value, Date.now())
}

function reset() {
  state.value = { ...STOPPED_CLOCK }
}

const fields = reactive({
  speed: formatOptional(props.targetSpeedKmh),
  incline: formatOptional(props.targetInclinePct),
  level: formatOptional(props.targetLevel),
  heartRate: '',
  distance: '',
})

const parsed = computed(() => ({
  speed: parseOptional(fields.speed, CARDIO_LIMITS.speed),
  incline: parseOptional(fields.incline, CARDIO_LIMITS.incline),
  level: parseOptional(fields.level, CARDIO_LIMITS.level, true),
  heartRate: parseOptional(fields.heartRate, CARDIO_LIMITS.heartRate, true),
  distance: parseOptional(fields.distance, CARDIO_LIMITS.distance),
}))

const errors = computed(() => ({
  speed: parsed.value.speed === undefined ? 'Zadej 0,1–80 km/h.' : null,
  incline: parsed.value.incline === undefined ? 'Zadej 0–40 %.' : null,
  level: parsed.value.level === undefined ? 'Zadej celé číslo 1–50.' : null,
  heartRate: parsed.value.heartRate === undefined ? 'Zadej 30–240 tepů/min.' : null,
  distance: parsed.value.distance === undefined ? 'Zadej 0–500 km.' : null,
}))
const invalid = computed(() => Object.values(errors.value).some(Boolean))
const canSave = computed(() => elapsed.value >= 1 && !invalid.value && !props.busy)

function save() {
  if (!canSave.value) return
  pause()
  const p = parsed.value
  emit('save', {
    duration_seconds: Math.max(1, Math.round(clockElapsedMs(state.value, Date.now()) / 1000)),
    speed_kmh: p.speed ?? null,
    incline_pct: p.incline ?? null,
    level: p.level ?? null,
    avg_heart_rate: p.heartRate ?? null,
    distance_km: p.distance ?? null,
  })
}

const status = computed(() => {
  if (timeUp.value) return 'Čas vypršel – ulož výsledek.'
  if (props.disabled) return 'Trénink je pozastavený.'
  if (running.value) return isTimer.value ? 'Odpočítávám' : 'Měřím'
  return elapsedMs.value > 0 ? 'Pozastaveno' : 'Připraveno'
})

const MODES: CardioMode[] = ['stopwatch', 'timer']
</script>

<template>
  <div class="cardio-tracker">
    <template v-if="!started">
      <div class="cardio-tracker__modes" role="radiogroup" :aria-label="`Měření – ${name}`">
        <button
          v-for="m in MODES"
          :key="m"
          type="button"
          role="radio"
          class="cardio-tracker__mode-option text-body-sm-semibold"
          :class="{ 'cardio-tracker__mode-option--active': chosenMode === m }"
          :aria-checked="chosenMode === m"
          @click="chosenMode = m"
        >
          {{ CARDIO_MODE_LABELS[m] }}
        </button>
      </div>
      <AppField
        v-model="durationText"
        :label="isTimer ? 'Doba časovače' : 'Cíl (nepovinné)'"
        inputmode="numeric"
        suffix="min"
        :error="durationError"
      />
    </template>
    <p v-else class="cardio-tracker__mode text-body-xs-semibold">
      {{ CARDIO_MODE_LABELS[mode] }}<template v-if="target && !isTimer"> · cíl {{ clock(target) }}</template>
    </p>
    <p class="cardio-tracker__time" role="timer" :aria-label="`${isTimer ? 'Zbývá' : 'Uplynulo'} ${clock(shown)}`">{{ clock(shown) }}</p>
    <div v-if="progress != null" class="cardio-tracker__progress" aria-hidden="true">
      <span class="cardio-tracker__progress-bar" :style="{ width: `${progress * 100}%` }" />
    </div>
    <p class="cardio-tracker__status text-body-sm" aria-live="polite">{{ status }}</p>

    <div class="cardio-tracker__controls">
      <AppButton v-if="running" variant="secondary" @click="pause">Pauza</AppButton>
      <AppButton v-else :disabled="!canStart" @click="start">{{ elapsedMs > 0 ? 'Pokračovat' : 'Start' }}</AppButton>
      <AppButton v-if="!running && elapsedMs > 0" variant="text" @click="reset">Vynulovat</AppButton>
    </div>

    <fieldset class="cardio-tracker__fields">
      <legend class="text-body-sm-semibold">Parametry (nepovinné)</legend>
      <AppField v-model="fields.speed" label="Rychlost" inputmode="decimal" suffix="km/h" :error="errors.speed" />
      <AppField v-model="fields.incline" label="Sklon" inputmode="decimal" suffix="%" :error="errors.incline" />
      <AppField v-model="fields.level" label="Úroveň / odpor" inputmode="numeric" :error="errors.level" />
      <AppField v-model="fields.heartRate" label="Průměrný tep" inputmode="numeric" suffix="tepů/min" :error="errors.heartRate" />
      <AppField v-model="fields.distance" label="Vzdálenost" inputmode="decimal" suffix="km" :error="errors.distance" />
    </fieldset>
    <p class="cardio-tracker__hint text-body-xs">
      Kalorie spočítáme z naměřeného času – podle tepu, u chůze a běhu podle rychlosti a sklonu, jinak podle typu aktivity.
      Zohledníme tvou váhu, a pokud máš souhlas s personalizací, i věk, pohlaví a výšku. Vzdálenost se dopočítá z rychlosti.
    </p>

    <div class="form-actions">
      <AppButton :busy="busy" :disabled="!canSave" @click="save">Uložit kardio</AppButton>
      <AppButton variant="text" :disabled="busy" @click="emit('skip')">Přeskočit cvik</AppButton>
    </div>
  </div>
</template>

<style scoped>
.cardio-tracker {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cardio-tracker__mode {
  color: #a24a00;
  text-align: center;
}

.cardio-tracker__modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-sm);
  padding: var(--space-sm);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.cardio-tracker__mode-option {
  min-height: 40px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-neutral-900);
  cursor: pointer;
}

.cardio-tracker__mode-option--active {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.cardio-tracker__mode-option:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.cardio-tracker__time {
  font-size: 56px;
  font-weight: var(--font-weight-medium);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--color-black-800);
}

.cardio-tracker__progress {
  height: 6px;
  border-radius: 999px;
  background: var(--color-neutral-300);
  overflow: hidden;
}

.cardio-tracker__progress-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--color-primary-main);
  transition: width 0.25s linear;
}

.cardio-tracker__status {
  color: var(--color-neutral-900);
  text-align: center;
}

.cardio-tracker__controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-md);
}

.cardio-tracker__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  border: 0;
}

.cardio-tracker__fields legend {
  grid-column: 1 / -1;
  margin-bottom: var(--space-md);
  padding: 0;
  color: var(--color-black-800);
}

.cardio-tracker__hint {
  color: var(--color-neutral-strong);
}
</style>
