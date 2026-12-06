import { parseDecimal } from './format'

export const PASSWORD_MIN_LENGTH = 8

export function isEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)
}

function outside(text: string, min: number, max: number, integer = false): boolean {
  const value = parseDecimal(text)
  return value === null || value < min || value > max || (integer && !Number.isInteger(value))
}

// Optional body measurements; empty text is valid and the ranges are the database checks.
export function ageError(text: string): string | null {
  return text && outside(text, 13, 120, true) ? 'Věk zadej v celých letech (13–120).' : null
}

export function heightError(text: string): string | null {
  return text && outside(text, 80, 260) ? 'Výška musí být 80–260 cm.' : null
}

export function weightError(text: string): string | null {
  return text && outside(text, 20, 400) ? 'Hmotnost musí být 20–400 kg.' : null
}
