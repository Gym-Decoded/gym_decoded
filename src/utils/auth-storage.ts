/**
 * Auth session storage shared by the app (gymdecoded.com) and the store (store.gymdecoded.com).
 * The session lives in first-party cookies on the parent domain, so signing in or out on one site applies to both.
 * A session is longer than one cookie may be (~4 kB), so it is split into numbered chunks: `<key>.0`, `<key>.1` …
 * Keep this file identical in gym_decoded/src/utils and store_gym_decoded/src/lib.
 */

/** Encoded characters per cookie; leaves room for the name and attributes under the 4096-byte limit. */
const CHUNK_SIZE = 3200
/** Browsers cap cookie lifetime at 400 days; Supabase still expires the refresh token on its own schedule. */
const MAX_AGE_SECONDS = 400 * 24 * 60 * 60

export interface CookieJar {
  read(): string
  write(cookie: string): void
}

type LegacyStorage = Pick<Storage, 'getItem' | 'removeItem'>

export interface SharedAuthStorageOptions {
  /** Parent domain, e.g. "gymdecoded.com"; ignored when the page is not on it (previews, localhost). */
  domain?: string
  jar?: CookieJar
  /** Where earlier builds kept the session; it is moved into the cookie on first read. */
  legacy?: LegacyStorage | null
  hostname?: string
  secure?: boolean
}

/** Outside a browser (Node tests, build scripts) there are no cookies, so nothing is stored. */
const documentJar: CookieJar = {
  read: () => (typeof document === 'undefined' ? '' : document.cookie),
  write: (cookie) => {
    if (typeof document !== 'undefined') document.cookie = cookie
  },
}

function browserLegacy(): LegacyStorage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** Splits an encoded value without cutting a %XX escape in half. */
function chunks(encoded: string): string[] {
  const out: string[] = []
  let start = 0
  while (start < encoded.length) {
    let end = Math.min(start + CHUNK_SIZE, encoded.length)
    const escape = encoded.lastIndexOf('%', end - 1)
    if (end < encoded.length && escape > end - 3) end = escape
    out.push(encoded.slice(start, end))
    start = end
  }
  return out
}

export function createSharedAuthStorage(options: SharedAuthStorageOptions = {}) {
  const jar = options.jar ?? documentJar
  const legacy = options.legacy === undefined ? browserLegacy() : options.legacy
  const hostname = options.hostname ?? globalThis.location?.hostname ?? ''
  const secure = options.secure ?? globalThis.location?.protocol === 'https:'
  const domain = options.domain?.trim().replace(/^\./, '').toLowerCase()
  const onDomain = !!domain && (hostname === domain || hostname.endsWith(`.${domain}`))

  const attributes = [`path=/`, 'samesite=lax', ...(onDomain ? [`domain=${domain}`] : []), ...(secure ? ['secure'] : [])].join('; ')

  function readAll(): Map<string, string> {
    const map = new Map<string, string>()
    for (const part of jar.read().split(';')) {
      const index = part.indexOf('=')
      if (index > 0) map.set(part.slice(0, index).trim(), part.slice(index + 1).trim())
    }
    return map
  }

  function chunkCount(cookies: Map<string, string>, key: string): number {
    let n = 0
    while (cookies.has(`${key}.${n}`)) n++
    return n
  }

  function readCookie(key: string): string | null {
    const cookies = readAll()
    const n = chunkCount(cookies, key)
    if (!n) return null
    let encoded = ''
    for (let i = 0; i < n; i++) encoded += cookies.get(`${key}.${i}`)
    try {
      return decodeURIComponent(encoded)
    } catch {
      return null
    }
  }

  function expire(key: string, from: number) {
    const n = chunkCount(readAll(), key)
    for (let i = from; i < n; i++) jar.write(`${key}.${i}=; max-age=0; ${attributes}`)
  }

  function setItem(key: string, value: string): void {
    const parts = chunks(encodeURIComponent(value))
    parts.forEach((part, i) => jar.write(`${key}.${i}=${part}; max-age=${MAX_AGE_SECONDS}; ${attributes}`))
    expire(key, parts.length)
    legacy?.removeItem(key)
  }

  function removeItem(key: string): void {
    expire(key, 0)
    legacy?.removeItem(key)
  }

  function getItem(key: string): string | null {
    const value = readCookie(key)
    if (value !== null) return value
    const stored = legacy?.getItem(key) ?? null
    if (stored !== null) setItem(key, stored)
    return stored
  }

  return { getItem, setItem, removeItem }
}
