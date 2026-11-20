/** Public, non-secret runtime configuration (VITE_* values are embedded into the bundle). */
export const STATUS_URL = (import.meta.env.VITE_STATUS_URL as string | undefined) || ''
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || ''
/** Google sign-in stays hidden until the provider is configured in Supabase Auth (#6). */
export const GOOGLE_AUTH_ENABLED = import.meta.env.VITE_AUTH_GOOGLE === 'true'
/** Sign in with Apple stays hidden until the owner configures the provider (#6). */
export const APPLE_AUTH_ENABLED = import.meta.env.VITE_AUTH_APPLE === 'true'
export const APP_URL = (import.meta.env.VITE_APP_URL as string | undefined) || (typeof window !== 'undefined' ? window.location.origin : '')
/** Web Push delivery needs a VAPID key and the deployed send-reminders function (#43). */
export const PUSH_ENABLED = Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY)
