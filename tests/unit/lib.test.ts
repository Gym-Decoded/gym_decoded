import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadDraft, type StepId } from '../../src/components/onboarding/draft'
import { addDays, diffDays, endOfMonth, formatMonthYear, isIsoDate, shiftMonth, startOfWeek, todayIn, weekday } from '../../src/lib/dates'
import { parseDecimal, plural } from '../../src/lib/format'
import { recoveryInfo, sortByReadiness } from '../../src/lib/recovery'
import { averageOfLogged, movingAverage } from '../../src/lib/stats'
import { canWithdraw, contactErrors } from '../../src/lib/shop'
import { errorMessage, unwrap } from '../../src/lib/errors'
import { useMutation } from '../../src/lib/mutation'
import { pathWithRedirect, safeRedirect } from '../../src/lib/redirect'
import { ageError, heightError, isEmail, weightError } from '../../src/lib/validation'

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

describe('isEmail', () => {
  it('accepts a single @ with a dotted domain', () => {
    expect(isEmail('jana@example.cz')).toBe(true)
    expect(isEmail('jana.novak+gym@mail.example.co.uk')).toBe(true)
  })

  it('rejects missing parts, spaces and extra @', () => {
    expect(isEmail('jana@example')).toBe(false)
    expect(isEmail('@example.cz')).toBe(false)
    expect(isEmail('jana@@example.cz')).toBe(false)
    expect(isEmail('jana novak@example.cz')).toBe(false)
    expect(isEmail(' jana@example.cz')).toBe(false)
    expect(isEmail('')).toBe(false)
  })
})

describe('useMutation request ids', () => {
  it('reuses the id only for a retry of the same arguments', async () => {
    const ids: string[] = []
    let fail = true
    const save = useMutation(async (requestId: string, grams: number) => {
      ids.push(requestId)
      if (fail) throw { code: '57014' }
      return grams
    })

    await save.run(100)
    await save.run(100)
    await save.run(150)
    fail = false
    await save.run(150)
    await save.run(150)

    expect(ids[1]).toBe(ids[0])
    expect(ids[2]).not.toBe(ids[1])
    expect(ids[3]).toBe(ids[2])
    expect(ids[4]).not.toBe(ids[3])
  })
})

describe('body measurement validation', () => {
  it('accepts empty text and the database ranges only', () => {
    expect(ageError('')).toBeNull()
    expect(ageError('13')).toBeNull()
    expect(ageError('12')).not.toBeNull()
    expect(ageError('20,5')).not.toBeNull()
    expect(heightError('260')).toBeNull()
    expect(heightError('79,9')).not.toBeNull()
    expect(weightError('400')).toBeNull()
    expect(weightError('400,1')).not.toBeNull()
    expect(weightError('abc')).not.toBeNull()
  })
})

describe('onboarding draft', () => {
  const order: StepId[] = [
    'name', 'goals', 'first-step', 'habits', 'planning', 'rhythm', 'activity', 'about', 'measurements',
    'referral', 'terms', 'consent', 'complete',
  ]
  const store = new Map<string, string>()
  const saved = (draft: unknown) => store.set('gd:u1:onboarding', JSON.stringify(draft))
  const load = () => loadDraft('u1', null, null, order)

  beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('resumes a version 2 draft at the step of its stored position', () => {
    saved({ version: 2, step: 5, name: 'Alex' })
    expect(load()).toMatchObject({ version: 3, stepId: 'planning', name: 'Alex' })
  })

  it('keeps a valid target typed into the five-step form and restarts at the first step', () => {
    const target = { energy_kcal: '2100,4', protein_g: '120', carbs_g: '200', fat_g: '70', water_ml: '2000' }
    saved({ step: 3, consent: false, target })
    expect(load()).toMatchObject({
      stepId: 'name',
      previousTarget: { energy_kcal: 2100, protein_g: 120, carbs_g: 200, fat_g: 70, water_ml: 2000 },
    })
    saved({ step: 3, consent: false, target: { ...target, energy_kcal: '500' } })
    expect(load().previousTarget).toBeNull()
  })

  it('does not resume the summary without a plan or past the goals with two weight goals', () => {
    saved({ version: 3, stepId: 'complete', plan: null })
    expect(load().stepId).toBe('consent')
    saved({ version: 3, stepId: 'about', goals: ['lose_weight', 'gain_weight'] })
    expect(load().stepId).toBe('goals')
  })
})

describe('redirects', () => {
  it('keeps only in-app targets', () => {
    expect(safeRedirect('/pozvanka/ab?qr=1')).toBe('/pozvanka/ab?qr=1')
    expect(safeRedirect('//evil.example')).toBe('/denik')
    expect(safeRedirect('https://evil.example')).toBe('/denik')
    expect(safeRedirect(undefined, '/uvod')).toBe('/uvod')
  })

  it('carries the target through registration', () => {
    expect(pathWithRedirect('/uvod', '/pozvanka/ab?qr=1')).toBe('/uvod?redirect=%2Fpozvanka%2Fab%3Fqr%3D1')
    expect(pathWithRedirect('/uvod', '//evil.example')).toBe('/uvod')
    expect(pathWithRedirect('/potvrzeni', null)).toBe('/potvrzeni')
  })
})
