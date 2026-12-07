const decimal1 = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 })
const decimal0 = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 })
const decimal2 = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 })
const nutrientDecimal = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 4 })

export function num(value: number | null | undefined, digits: 0 | 1 | 2 = 1): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return (digits === 0 ? decimal0 : digits === 2 ? decimal2 : decimal1).format(value)
}

export function kcal(value: number | null | undefined): string {
  return value == null ? '—' : `${num(value, 0)} kcal`
}

export function grams(value: number | null | undefined): string {
  return value == null ? '—' : `${num(value)} g`
}

export function nutrientAmount(value: number, unit: string): string {
  const amount = value > 0 && value < 0.0001 ? '< 0,0001' : nutrientDecimal.format(value)
  return `${amount} ${unit}`
}

export function kg(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : `${num(value)} kg`
}

/** Accepts both decimal comma and dot; returns null for anything that is not a plain number. */
export function parseDecimal(input: string | number | null | undefined): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null
  if (input == null) return null
  const text = String(input).trim().replace(/\s/g, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

/** Czech plural: plural(1, 'den', 'dny', 'dní'). */
export function plural(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count)
  if (abs === 1) return one
  if (Number.isInteger(abs) && abs >= 2 && abs <= 4) return few
  return many
}

export function duration(seconds: number | null | undefined): string {
  if (seconds == null) return '—'
  const total = Math.max(0, Math.round(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h > 0) return `${h} h ${m} min`
  return `${m} min`
}

export function clock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function czk(value: number | null | undefined): string {
  if (value == null) return '—'
  return new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK', maximumFractionDigits: 0 }).format(value)
}
