const PREFIX = 'gd:'

function key(userId: string, name: string): string {
  return `${PREFIX}${userId}:${name}`
}

/** Per-account browser storage, cleared on sign-out. */
export function readUserItem<T>(userId: string | undefined, name: string, scope: 'local' | 'session' = 'local'): T | null {
  if (!userId) return null
  try {
    const storage = scope === 'session' ? sessionStorage : localStorage
    const raw = storage.getItem(key(userId, name))
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeUserItem(userId: string | undefined, name: string, value: unknown, scope: 'local' | 'session' = 'local'): void {
  if (!userId) return
  try {
    const storage = scope === 'session' ? sessionStorage : localStorage
    if (value === null || value === undefined) storage.removeItem(key(userId, name))
    else storage.setItem(key(userId, name), JSON.stringify(value))
  } catch {
    // Storage can be full or disabled.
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
