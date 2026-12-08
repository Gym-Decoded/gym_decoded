import { describe, expect, it } from 'vitest'
import { createSharedAuthStorage, type CookieJar } from '../../src/utils/auth-storage'
import { STORE_URL, storeUrlFor } from '../../src/lib/config'

/** In-memory cookie jar that honours max-age=0 and records the attributes of every write. */
function fakeJar() {
  const cookies = new Map<string, string>()
  const writes: string[] = []
  const jar: CookieJar = {
    read: () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
    write: (cookie) => {
      writes.push(cookie)
      const [pair, ...attrs] = cookie.split('; ')
      const [name, value] = [pair!.slice(0, pair!.indexOf('=')), pair!.slice(pair!.indexOf('=') + 1)]
      if (attrs.includes('max-age=0')) cookies.delete(name)
      else cookies.set(name, value)
    },
  }
  return { jar, cookies, writes }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => void data.delete(k), data }
}

const KEY = 'sb-supabase-auth-token'
const session = JSON.stringify({ access_token: 'a'.repeat(5000), user: { email: 'jana@example.cz', name: 'Jana; "Nováková"' } })

describe('shared auth storage', () => {
  it('splits a long session into cookies on the parent domain and reads it back', () => {
    const { jar, cookies, writes } = fakeJar()
    const storage = createSharedAuthStorage({ jar, legacy: null, domain: '.gymdecoded.com', hostname: 'store.gymdecoded.com', secure: true })
    storage.setItem(KEY, session)
    expect(cookies.size).toBeGreaterThan(1)
    expect(Math.max(...writes.map((w) => w.length))).toBeLessThan(4096)
    expect(writes[0]).toContain('domain=gymdecoded.com')
    expect(writes[0]).toContain('secure')
    expect(storage.getItem(KEY)).toBe(session)

    // The other site sees the same session through the same cookies.
    const app = createSharedAuthStorage({ jar, legacy: null, domain: 'gymdecoded.com', hostname: 'gymdecoded.com' })
    expect(app.getItem(KEY)).toBe(session)
  })

  it('drops chunks left over from a longer session and clears everything on sign-out', () => {
    const { jar, cookies } = fakeJar()
    const storage = createSharedAuthStorage({ jar, legacy: null })
    storage.setItem(KEY, session)
    storage.setItem(KEY, '{"short":true}')
    expect([...cookies.keys()]).toEqual([`${KEY}.0`])
    expect(storage.getItem(KEY)).toBe('{"short":true}')
    storage.removeItem(KEY)
    expect(cookies.size).toBe(0)
    expect(storage.getItem(KEY)).toBeNull()
  })

  it('keeps a host-only cookie when the page is not on the configured domain', () => {
    const { jar, writes } = fakeJar()
    createSharedAuthStorage({ jar, legacy: null, domain: 'gymdecoded.com', hostname: 'preview.example.dev' }).setItem(KEY, '{}')
    expect(writes[0]).not.toContain('domain=')
  })

  it('moves a session saved by an earlier build from localStorage into the cookie', () => {
    const { jar } = fakeJar()
    const legacy = memoryStorage({ [KEY]: session })
    const storage = createSharedAuthStorage({ jar, legacy })
    expect(storage.getItem(KEY)).toBe(session)
    expect(legacy.data.has(KEY)).toBe(false)
    expect(createSharedAuthStorage({ jar, legacy: null }).getItem(KEY)).toBe(session)
  })
})

describe('store links', () => {
  it('forwards old in-app shop paths to the same page of the store', () => {
    expect(storeUrlFor('/obchod')).toBe(`${STORE_URL}/`)
    expect(storeUrlFor('/obchod/produkt/tricko-core?barva=cerna')).toBe(`${STORE_URL}/produkt/tricko-core?barva=cerna`)
    expect(storeUrlFor('/obchod/objednavky/12')).toBe(`${STORE_URL}/objednavky/12`)
  })
})
