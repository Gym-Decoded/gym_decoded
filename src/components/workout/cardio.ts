import { computed, reactive } from 'vue'
import { num } from '../../lib/format'

import type { CardioMode, CardioTargets } from '../../lib/api/workouts'

export type { CardioMode, CardioTargets }

export const CARDIO_MODE_LABELS: Record<CardioMode, string> = { stopwatch: 'Stopky', timer: 'Časovač' }

export const ENERGY_METHOD_LABELS: Record<string, string> = {
  heart_rate: 'podle tepové frekvence',
  speed: 'podle rychlosti a sklonu',
  met: 'podle typu aktivity',
}

export type CardioFieldKey = 'duration' | 'speed' | 'incline' | 'level' | 'heartRate' | 'distance'

export interface CardioFieldDef {
  label: string
  inputmode: 'numeric' | 'decimal'
  suffix?: string
  /** Limits shared with the database checks (duration in minutes). */
  min: number
  max: number
  integer?: boolean
  error: string
}

export const CARDIO_FIELDS: Record<CardioFieldKey, CardioFieldDef> = {
  duration: { label: 'Doba', inputmode: 'numeric', suffix: 'min', min: 1, max: 360, integer: true, error: 'Zadej 1–360 min.' },
  speed: { label: 'Rychlost', inputmode: 'decimal', suffix: 'km/h', min: 0.1, max: 80, error: 'Zadej 0,1–80 km/h.' },
  incline: { label: 'Sklon', inputmode: 'decimal', suffix: '%', min: 0, max: 40, error: 'Zadej 0–40 %.' },
  level: { label: 'Úroveň / odpor', inputmode: 'numeric', min: 1, max: 50, integer: true, error: 'Zadej celé číslo 1–50.' },
  heartRate: { label: 'Průměrný tep', inputmode: 'numeric', suffix: 'tepů/min', min: 30, max: 240, integer: true, error: 'Zadej 30–240 tepů/min.' },
  distance: { label: 'Vzdálenost', inputmode: 'decimal', suffix: 'km', min: 0, max: 500, error: 'Zadej 0–500 km.' },
}

export function parseCardioField(key: CardioFieldKey, text: string): number | null | undefined {
  const field = CARDIO_FIELDS[key]
  return parseOptional(text, field, field.integer)
}

/** Text inputs for the given cardio fields with their parsed values (undefined = invalid) and errors. */
export function useCardioFields<K extends CardioFieldKey>(initial: Record<K, string>) {
  const keys = Object.keys(initial) as K[]
  const fields = reactive({ ...initial }) as Record<K, string>
  const parsed = computed(() => Object.fromEntries(keys.map((k) => [k, parseCardioField(k, fields[k])])) as Record<K, number | null | undefined>)
  const errors = computed(
    () => Object.fromEntries(keys.map((k) => [k, parsed.value[k] === undefined ? CARDIO_FIELDS[k].error : null])) as Record<K, string | null>,
  )
  const invalid = computed(() => keys.some((k) => errors.value[k]))
  return { keys, fields, parsed, errors, invalid }
}

/** "Časovač 20 min · 6 km/h · sklon 5 % · úroveň 8" */
export function cardioSummary(t: CardioTargets): string {
  const parts = [CARDIO_MODE_LABELS[t.cardio_mode] + (t.target_duration_seconds ? ` ${Math.round(t.target_duration_seconds / 60)} min` : '')]
  if (t.target_speed_kmh != null) parts.push(`${num(t.target_speed_kmh)} km/h`)
  if (t.target_incline_pct != null) parts.push(`sklon ${num(t.target_incline_pct)} %`)
  if (t.target_level != null) parts.push(`úroveň ${t.target_level}`)
  return parts.join(' · ')
}

/**
 * Parses an optional numeric field: empty text → null, a valid number within the range → the number,
 * anything else → undefined (invalid).
 */
export function parseOptional(text: string, range: { min: number; max: number }, integer = false): number | null | undefined {
  const trimmed = text.trim()
  if (!trimmed) return null
  const value = Number(trimmed.replace(/\s/g, '').replace(',', '.'))
  if (!/^\d+([.,]\d+)?$/.test(trimmed.replace(/\s/g, '')) || !Number.isFinite(value)) return undefined
  if (integer && !Number.isInteger(value)) return undefined
  return value >= range.min && value <= range.max ? value : undefined
}

export function formatOptional(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',')
}

/** Stopwatch state kept as absolute times, so reloads and sleeping devices keep counting correctly. */
export interface CardioClock {
  accumulatedMs: number
  /** Epoch ms when the current run started; null while stopped. */
  runningSince: number | null
  /** Measurement chosen when the block started (falls back to the routine settings). */
  mode?: CardioMode
  targetSeconds?: number | null
}

export const STOPPED_CLOCK: CardioClock = { accumulatedMs: 0, runningSince: null }

export function clockElapsedMs(c: CardioClock, now: number): number {
  return c.accumulatedMs + (c.runningSince != null ? Math.max(0, now - c.runningSince) : 0)
}

export function pauseClock(c: CardioClock, now: number): CardioClock {
  return c.runningSince == null ? c : { ...c, accumulatedMs: clockElapsedMs(c, now), runningSince: null }
}

/** Measured block sent to the server; optional values are null. */
export interface CardioResult {
  duration_seconds: number
  speed_kmh: number | null
  incline_pct: number | null
  level: number | null
  avg_heart_rate: number | null
  distance_km: number | null
}
