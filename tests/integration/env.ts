import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import pg from 'pg'
import type { Database } from '../../src/types/database'

// Defaults are the fixed, public development keys of the Supabase CLI stack (`npx supabase start`).
export const API_URL = process.env.SUPABASE_TEST_URL ?? 'http://127.0.0.1:54321'
const PUBLISHABLE_KEY = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const SECRET_KEY = process.env.SUPABASE_TEST_SECRET_KEY ?? 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'
const DB_URL = process.env.SUPABASE_TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'

// These suites create users, orders and deletions. They must never touch production personal data.
const isLocal = (url: string) => /^(https?|postgresql):\/\/([^@/]*@)?(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(url)
if ((!isLocal(API_URL) || !isLocal(DB_URL)) && process.env.SUPABASE_TEST_ALLOW_REMOTE !== 'isolated-test-project') {
  throw new Error(`Integration tests mutate data and only run against a local stack (got ${API_URL}).`)
}

export type Client = SupabaseClient<Database>

const options = { auth: { persistSession: false, autoRefreshToken: false } }

export const admin: Client = createClient<Database>(API_URL, SECRET_KEY, options)

export function anonClient(): Client {
  return createClient<Database>(API_URL, PUBLISHABLE_KEY, options)
}

export interface TestUser {
  id: string
  email: string
  password: string
  client: Client
}

export async function createUser(label: string): Promise<TestUser> {
  const email = `${label}-${randomUUID().slice(0, 8)}@example.test`
  const password = `Test-${randomUUID()}`
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw created.error
  const client = anonClient()
  const signedIn = await client.auth.signInWithPassword({ email, password })
  if (signedIn.error) throw signedIn.error
  return { id: created.data.user.id, email, password, client }
}

export async function deleteUser(user: TestUser | undefined) {
  if (user) await admin.auth.admin.deleteUser(user.id).catch(() => undefined)
}

/** Makes `a` and `b` confirmed friends through the public API. */
export async function befriend(a: TestUser, b: TestUser) {
  const sent = await a.client.rpc('send_friend_request', { p_user_id: b.id })
  if (sent.error) throw sent.error
  const requests = await b.client.rpc('get_friend_requests')
  if (requests.error) throw requests.error
  const received = (requests.data as unknown as { received: { request_id: number; user_id: string }[] }).received
  const request = received.find((r) => r.user_id === a.id)
  if (!request) throw new Error('friend request not delivered')
  const accepted = await b.client.rpc('respond_friend_request', { p_request_id: request.request_id, p_accept: true })
  if (accepted.error) throw accepted.error
}

/** Superuser SQL for test setup only (e.g. toggling the owner-only shop switch). */
export async function sql<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: DB_URL })
  await client.connect()
  try {
    return (await client.query<T>(text, params)).rows
  } finally {
    await client.end()
  }
}

export function must<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error) throw result.error
  if (result.data == null) throw new Error('empty result')
  return result.data as NonNullable<T>
}
