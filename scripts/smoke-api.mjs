// Read-only smoke test of a deployed Gym Decoded API with the public (publishable) client key (#2, #9, #41).
// Never changes data: the only write is an insert the server must reject.
//
//   SMOKE_SUPABASE_URL=https://supabase.gymdecoded.com SMOKE_SUPABASE_KEY=sb_publishable_… node scripts/smoke-api.mjs
//   Optional SMOKE_EMAIL / SMOKE_PASSWORD of a dedicated test account add the signed-in catalogue checks.
import { createClient } from '@supabase/supabase-js'

const url = process.env.SMOKE_SUPABASE_URL
const key = process.env.SMOKE_SUPABASE_KEY
if (!url || !key) {
  console.error('Set SMOKE_SUPABASE_URL and SMOKE_SUPABASE_KEY (publishable key only).')
  process.exit(2)
}
if (/^sb_secret_|service_role/.test(key)) {
  console.error('Refusing to run with a secret key: the smoke test must use the public client key.')
  process.exit(2)
}

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })

const health = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key } })
check('Auth health responds', health.ok, `HTTP ${health.status}`)

const settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json()
check('E-mail sign-up enabled with confirmation', settings.external?.email === true && settings.mailer_autoconfirm === false)

const shop = await client.rpc('get_shop_status')
check('Public shop status readable', !shop.error, shop.error?.message ?? JSON.stringify(shop.data))

const anonSearch = await client.rpc('search_foods', { p_query: 'jogurt', p_limit: 5 })
check('Anonymous catalogue search is refused', Boolean(anonSearch.error), anonSearch.error?.code ?? 'returned data')

const anonWrite = await client.from('foods').insert({ name: 'smoke', kind: 'food', base_unit: 'g', nutrients: {} })
check('Anonymous catalogue write is refused', Boolean(anonWrite.error), anonWrite.error?.code ?? 'insert accepted!')

const anonDiary = await client.from('food_log_entries').select('id').limit(1)
check('Anonymous diary read returns nothing', Boolean(anonDiary.error) || (anonDiary.data ?? []).length === 0, anonDiary.error?.code ?? '0 rows')

if (process.env.SMOKE_EMAIL && process.env.SMOKE_PASSWORD) {
  const signIn = await client.auth.signInWithPassword({ email: process.env.SMOKE_EMAIL, password: process.env.SMOKE_PASSWORD })
  check('Test account signs in', !signIn.error, signIn.error?.message ?? '')
  if (!signIn.error) {
    const started = performance.now()
    const search = await client.rpc('search_foods', { p_query: 'jogurt', p_limit: 20 })
    check('Signed-in search returns at most 20 products', !search.error && search.data.length <= 20, `${search.data?.length ?? 0} rows in ${Math.round(performance.now() - started)} ms`)
    const barcode = await client.rpc('get_food_by_barcode', { p_barcode: '5449000000996' })
    check('Barcode lookup works', !barcode.error, `${barcode.data?.length ?? 0} rows`)
    const write = await client.from('foods').update({ name: 'smoke' }).is('owner_id', null).select('id')
    check('Signed-in user cannot change the managed catalogue', Boolean(write.error) || (write.data ?? []).length === 0, write.error?.code ?? `${write.data?.length ?? 0} rows`)
    await client.auth.signOut()
  }
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
