// The local Supabase CLI stack (`npx supabase start`) shared by the integration and E2E suites.
// Defaults are the stack's fixed, public development keys.
export const API_URL = process.env.SUPABASE_TEST_URL ?? 'http://127.0.0.1:54321'
export const PUBLISHABLE_KEY = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
export const SECRET_KEY = process.env.SUPABASE_TEST_SECRET_KEY ?? 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'
export const DB_URL = process.env.SUPABASE_TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
export const MAILPIT_URL = process.env.SUPABASE_TEST_MAILPIT_URL ?? 'http://127.0.0.1:54324'

// These suites create users, orders and deletions. They must never touch production personal data.
const isLocal = (url: string) => /^(https?|postgresql):\/\/([^@/]*@)?(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(url)
if ((!isLocal(API_URL) || !isLocal(DB_URL)) && process.env.SUPABASE_TEST_ALLOW_REMOTE !== 'isolated-test-project') {
  throw new Error(`Tests mutate data and only run against a local stack (got ${API_URL}).`)
}
