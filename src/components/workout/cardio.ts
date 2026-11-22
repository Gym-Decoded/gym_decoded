import { num } from '../../lib/format'

export type CardioMode = 'stopwatch' | 'timer'

/** Optional cardio settings of a routine item (null = not set). */
export interface CardioTargetsValue {
  cardio_mode: CardioMode
  target_duration_seconds: number | null
  target_speed_kmh: number | null
  target_incline_pct: number | null
  target_level: number | null
}

export const CARDIO_MODE_LABELS: Record<CardioMode, string> = { stopwatch: 'Stopky', timer: 'Časovač' }

export const ENERGY_METHOD_LABELS: Record<string, string> = {
  heart_rate: 'podle tepové frekvence',
  speed: 'podle rychlosti a sklonu',
  met: 'podle typu aktivity',
}

/** Field limits shared with the database checks. */
export const CARDIO_LIMITS = {
  durationMinutes: { min: 1, max: 360 },
  speed: { min: 0.1, max: 80 },
  incline: { min: 0, max: 40 },
  level: { min: 1, max: 50 },
  heartRate: { min: 30, max: 240 },
  distance: { min: 0, max: 500 },
} as const

/** "Časovač 20 min · 6 km/h · sklon 5 % · úroveň 8" */
export function cardioSummary(t: CardioTargetsValue): string {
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
