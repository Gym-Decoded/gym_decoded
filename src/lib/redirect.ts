import type { LocationQueryValue } from 'vue-router'

type QueryValue = LocationQueryValue | LocationQueryValue[] | undefined

/** In-app path from a `redirect` query value; external and protocol-relative targets fall back. */
export function safeRedirect(value: QueryValue, fallback = '/denik'): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback
}

/** `path` carrying the safe `redirect` target on through registration, e-mail confirmation and onboarding. */
export function pathWithRedirect(path: string, value: QueryValue): string {
  const target = safeRedirect(value, '')
  return target ? `${path}?redirect=${encodeURIComponent(target)}` : path
}
