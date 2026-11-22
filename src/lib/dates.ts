import { ref } from 'vue'

/** Local calendar date (YYYY-MM-DD) in the given IANA time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  } catch {
    return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  }
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number)
  return [y ?? 1970, m ?? 1, d ?? 1]
}

/** Calendar arithmetic on dates only (no clock), so DST changes never shift the day. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = parts(iso)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = parts(a)
  const [by, bm, bd] = parts(b)
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000)
}

/** ISO weekday 1 = Monday … 7 = Sunday. */
export function weekday(iso: string): number {
  const [y, m, d] = parts(iso)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return day === 0 ? 7 : day
}

export function startOfWeek(iso: string): string {
  return addDays(iso, 1 - weekday(iso))
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`
}

/** First day of the month `months` away from the month containing `iso`. */
export function shiftMonth(iso: string, months: number): string {
  const [y, m] = parts(iso)
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 10)
}

export function endOfMonth(iso: string): string {
  return addDays(shiftMonth(iso, 1), -1)
}

const WEEKDAY_SHORT = ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne']
const WEEKDAY_LONG = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle']
const MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince']
const MONTHS_NOMINATIVE = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec']

/** "listopad 2026" */
export function formatMonthYear(iso: string): string {
  const [y, m] = parts(iso)
  return `${MONTHS_NOMINATIVE[m - 1]} ${y}`
}

export function weekdayShort(iso: string): string {
  return WEEKDAY_SHORT[weekday(iso) - 1] ?? ''
}

export function formatDate(iso: string): string {
  const [y, m, d] = parts(iso)
  return `${d}. ${m}. ${y}`
}

export function formatDayMonth(iso: string): string {
  const [, m, d] = parts(iso)
  return `${d}. ${m}.`
}

export function formatLongDate(iso: string): string {
  const [y, m, d] = parts(iso)
  return `${WEEKDAY_LONG[weekday(iso) - 1]} ${d}. ${MONTHS[m - 1]} ${y}`
}

/** "Dnes", "Včera", "Zítra" or "pá 20. 11." relative to the user's today. */
export function relativeDayLabel(iso: string, today: string): string {
  const diff = diffDays(iso, today)
  if (diff === 0) return 'Dnes'
  if (diff === -1) return 'Včera'
  if (diff === 1) return 'Zítra'
  return `${weekdayShort(iso)} ${formatDayMonth(iso)}`
}

export function formatTime(value: string | Date, timeZone?: string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return new Intl.DateTimeFormat('cs-CZ', { hour: '2-digit', minute: '2-digit', timeZone }).format(date)
}

export function formatDateTime(value: string | Date, timeZone?: string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(date)
}

/** Reactive "now" ticking every `intervalMs`; refreshed when a sleeping tab becomes visible again. */
export function useNow(intervalMs = 1000) {
  const now = ref(Date.now())
  let timer: ReturnType<typeof setInterval> | undefined
  const onVisible = () => {
    if (document.visibilityState === 'visible') now.value = Date.now()
  }
  function start() {
    stop()
    now.value = Date.now()
    timer = setInterval(() => (now.value = Date.now()), intervalMs)
    document.addEventListener('visibilitychange', onVisible)
  }
  function stop() {
    if (timer) clearInterval(timer)
    timer = undefined
    document.removeEventListener('visibilitychange', onVisible)
  }
  return { now, start, stop }
}
