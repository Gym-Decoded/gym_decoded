const PREFIX = 'gd:'

function key(userId: string, name: string): string {
  return `${PREFIX}${userId}:${name}`
}

/** Per-account local storage; everything is removed on sign-out so another account never sees it. */
export function readUserItem<T>(userId: string | undefined, name: string): T | null {
  if (!userId) return null
  try {
    const raw = localStorage.getItem(key(userId, name))
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeUserItem(userId: string | undefined, name: string, value: unknown): void {
  if (!userId) return
  try {
    if (value === null || value === undefined) localStorage.removeItem(key(userId, name))
    else localStorage.setItem(key(userId, name), JSON.stringify(value))
  } catch {
    // Storage full or disabled: drafts are a convenience only.
  }
}

export function clearUserStorage(userId?: string): void {
  try {
    const prefix = userId ? `${PREFIX}${userId}:` : PREFIX
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(prefix)) localStorage.removeItem(k)
    }
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i)
      if (k?.startsWith(PREFIX)) sessionStorage.removeItem(k)
    }
  } catch {
    // ignore
  }
}

export function newRequestId(): string {
  const c: Crypto = globalThis.crypto
  if (typeof c.randomUUID === 'function') return c.randomUUID()
  const bytes = c.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b: number) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
