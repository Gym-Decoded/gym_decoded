import { describe, expect, it } from 'vitest'
import { addDays, diffDays, endOfMonth, formatMonthYear, isIsoDate, shiftMonth, startOfWeek, todayIn, weekday } from '../../src/lib/dates'
import { parseDecimal, plural } from '../../src/lib/format'
import { recoveryInfo, sortByReadiness } from '../../src/lib/recovery'
import { averageOfLogged, brzycki, movingAverage } from '../../src/lib/stats'
import { canWithdraw, contactErrors } from '../../src/lib/shop'
import { errorMessage, unwrap } from '../../src/lib/errors'

describe('dates', () => {
  it('uses the user time zone for "today" around midnight', () => {
    const instant = new Date('2026-03-28T23:30:00Z')
    expect(todayIn('Europe/Prague', instant)).toBe('2026-03-29')
    expect(todayIn('America/New_York', instant)).toBe('2026-03-28')
  })

  it('does calendar arithmetic across DST changes', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24')
    expect(diffDays('2026-03-30', '2026-03-28')).toBe(2)
  })

  it('starts weeks on Monday (ISO)', () => {
    expect(weekday('2026-11-22')).toBe(7)
    expect(startOfWeek('2026-11-22')).toBe('2026-11-16')
  })

  it('moves between months for the diary calendar', () => {
    expect(shiftMonth('2026-01-31', -1)).toBe('2025-12-01')
    expect(shiftMonth('2026-11-22', 2)).toBe('2027-01-01')
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29')
    expect(formatMonthYear('2026-11-22')).toBe('listopad 2026')
  })

  it('rejects impossible dates', () => {
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2028-02-29')).toBe(true)
  })
})

describe('parseDecimal', () => {
  it('accepts a decimal comma or dot and rejects other text', () => {
    expect(parseDecimal('72,5')).toBe(72.5)
    expect(parseDecimal(' 72.5 ')).toBe(72.5)
    expect(parseDecimal('1 250')).toBe(1250)
    expect(parseDecimal('7O')).toBeNull()
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('1e3')).toBeNull()
  })

  it('chooses Czech plural forms', () => {
    expect([1, 2, 5].map((n) => plural(n, 'den', 'dny', 'dní'))).toEqual(['den', 'dny', 'dní'])
  })
})

describe('recovery (#42)', () => {
  const now = Date.parse('2026-11-20T12:00:00Z')
  const inHours = (h: number) => new Date(now + h * 3600_000).toISOString()

  it('is ready when the countdown passed or never started', () => {
    expect(recoveryInfo(null, now).status).toBe('ready')
    expect(recoveryInfo(inHours(-1), now)).toMatchObject({ status: 'ready', label: 'Připraveno' })
  })

  it('is yellow with exactly one day left and red with two or more', () => {
    expect(recoveryInfo(inHours(5), now)).toMatchObject({ status: 'almost', daysLeft: 1, label: 'Zbývá 1 den' })
    expect(recoveryInfo(inHours(30), now)).toMatchObject({ status: 'resting', daysLeft: 2, label: 'Zbývají 2 dny' })
    expect(recoveryInfo(inHours(100), now)).toMatchObject({ status: 'resting', daysLeft: 5, label: 'Zbývá 5 dní' })
  })

  it('lists ready routines first, each group in Czech alphabetical order', () => {
    const sorted = sortByReadiness(
      [
        { name: 'Záda', ready_at: null },
        { name: 'Čtvrtek', ready_at: inHours(30) },
        { name: 'Celé tělo', ready_at: inHours(5) },
        { name: 'Břicho', ready_at: null },
      ],
      now,
    )
    expect(sorted.map((w) => w.name)).toEqual(['Břicho', 'Záda', 'Celé tělo', 'Čtvrtek'])
  })
})

describe('statistics', () => {
  it('averages only logged days', () => {
    expect(
      averageOfLogged([
        { day: '2026-11-16', value: 2000 },
        { day: '2026-11-17', value: null },
        { day: '2026-11-18', value: 1000 },
      ]),
    ).toBe(1500)
    expect(averageOfLogged([{ day: '2026-11-16', value: null }])).toBeNull()
  })

  it('computes a trailing 7-day moving average over calendar days', () => {
    const result = movingAverage([
      { date: '2026-11-01', value: 80 },
      { date: '2026-11-05', value: 78 },
      { date: '2026-11-08', value: 76 },
    ])
    expect(result.map((p) => p.value)).toEqual([80, 79, 77])
  })

  it('estimates e1RM with Brzycki only inside its valid domain (#25)', () => {
    expect(brzycki(100, 1)).toBe(100)
    expect(brzycki(100, 10)).toBeCloseTo(133.33, 2)
    expect(brzycki(0, 10)).toBeNull()
    expect(brzycki(100, 37)).toBeNull()
  })
})

describe('shop helpers', () => {
  it('validates the delivery address like the database', () => {
    const valid = { full_name: 'Jana Nováková', email: 'jana@example.cz', phone: '', street: 'Dlouhá 1', city: 'Praha', postal_code: '110 00' }
    expect(Object.values(contactErrors(valid)).every((e) => e === null)).toBe(true)
    const invalid = contactErrors({ ...valid, postal_code: '1100', email: 'jana', phone: 'abc' })
    expect(invalid.postal_code).toBeTruthy()
    expect(invalid.email).toBeTruthy()
    expect(invalid.phone).toBeTruthy()
  })

  it('allows withdrawal until 14 days after delivery', () => {
    const now = Date.parse('2026-11-20T12:00:00Z')
    expect(canWithdraw({ status: 'shipped', delivered_at: null }, now)).toBe(true)
    expect(canWithdraw({ status: 'delivered', delivered_at: '2026-11-10T12:00:00Z' }, now)).toBe(true)
    expect(canWithdraw({ status: 'delivered', delivered_at: '2026-11-01T12:00:00Z' }, now)).toBe(false)
    expect(canWithdraw({ status: 'cancelled', delivered_at: null }, now)).toBe(false)
  })
})

describe('errors', () => {
  it('throws the Supabase error and returns data otherwise', () => {
    expect(unwrap({ data: 1, error: null })).toBe(1)
    expect(() => unwrap({ data: null, error: { message: 'x' } })).toThrow()
  })

  it('maps server hints to Czech text without echoing raw server messages', () => {
    expect(errorMessage({ hint: 'sales_disabled', message: 'Sales are not enabled yet' })).toMatch(/Prodej/)
    expect(errorMessage({ message: 'relation "secret_table" does not exist', code: '42P01' })).not.toMatch(/secret_table/)
    expect(errorMessage({ message: 'Invalid login credentials' })).toBe('Nesprávný e-mail nebo heslo.')
  })
})
