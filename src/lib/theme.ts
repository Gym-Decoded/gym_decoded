import { readonly, ref } from 'vue'

export type ThemePreference = 'system' | 'light' | 'dark'

// Device preference, deliberately outside the per-account `gd:` storage so it survives sign-out.
export const THEME_STORAGE_KEY = 'gym-decoded-theme'
const THEME_COLORS = { light: '#0167ee', dark: '#0f131a' } as const

const preference = ref<ThemePreference>(readPreference())
let media: MediaQueryList | null = null

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

function resolveTheme(value: ThemePreference, systemDark: boolean): 'light' | 'dark' {
  return value === 'system' ? (systemDark ? 'dark' : 'light') : value
}

function apply() {
  const theme = resolveTheme(preference.value, media?.matches ?? false)
  const root = document.documentElement
  if (theme === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}

export function initTheme() {
  if (!media) {
    media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', apply)
  }
  apply()
}

export function setThemePreference(value: ThemePreference) {
  preference.value = value
  try {
    if (value === 'system') localStorage.removeItem(THEME_STORAGE_KEY)
    else localStorage.setItem(THEME_STORAGE_KEY, value)
  } catch {
    // Storage can be disabled; the choice still applies for this session.
  }
  apply()
}

export function useTheme() {
  return { preference: readonly(preference), setThemePreference }
}
