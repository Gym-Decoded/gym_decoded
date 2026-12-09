// Smoke test of the deployed Gym Decoded API with the public (publishable) client key (#2, #9, #37, #41, #49).
// Never changes app data: the only app write is an insert the server must reject.
//
//   SMOKE_SUPABASE_URL=https://supabase.gymdecoded.com SMOKE_SUPABASE_KEY=sb_publishable_… node scripts/smoke-api.mjs
//   Optional SMOKE_EMAIL / SMOKE_PASSWORD of a dedicated test account add the signed-in catalogue checks.
//   Optional SMOKE_SITE_URL (default https://gymdecoded.com) is the public web checked as the `web` component.
//
// In GitHub Actions (GITHUB_RUN_ID set) with STATUS_INGEST_TOKEN, the result of every status page component is stored
// through `record_status_checks`, and earlier runs that failed before they could store anything (server unreachable)
// are backfilled from the run history with GITHUB_TOKEN.
import { createClient } from '@supabase/supabase-js'

const url = process.env.SMOKE_SUPABASE_URL
const key = process.env.SMOKE_SUPABASE_KEY
const siteUrl = (process.env.SMOKE_SITE_URL || 'https://gymdecoded.com').replace(/\/+$/, '')
if (!url || !key) {
  console.error('Set SMOKE_SUPABASE_URL and SMOKE_SUPABASE_KEY (publishable key only).')
  process.exit(2)
}
if (/^sb_secret_|service_role/.test(key)) {
  console.error('Refusing to run with a secret key: the smoke test must use the public client key.')
  process.exit(2)
}

/** Name of the workflow step that runs this script; backfill only trusts failures of this step. */
const SMOKE_STEP = 'Production smoke test'
const BACKFILL_DAYS = 7
const UNREACHABLE = 'Server nebyl z externí kontroly dostupný'

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const startedAt = new Date()
const results = []

/** Runs one check; `component` maps it to a status page component (null = not shown there). */
async function check(component, name, run) {
  const started = performance.now()
  let ok = false
  let detail = ''
  try {
    ;({ ok, detail = '' } = await run())
  } catch (error) {
    detail = error instanceof Error ? error.message : String(error)
  }
  results.push({ component, name, ok: Boolean(ok), detail, ms: Math.round(performance.now() - started) })
}

const websiteChecks = [
  ['web', `${siteUrl}/`],
  ['store', 'https://store.gymdecoded.com/'],
  ['dev', 'https://dev.gymdecoded.com/'],
]

await Promise.all(websiteChecks.map(([component, site]) =>
  check(component, `${new URL(site).host} responds`, async () => {
    const response = await fetch(site, { signal: AbortSignal.timeout(10_000) })
    await response.body?.cancel()
    return { ok: response.ok, detail: `HTTP ${response.status}` }
  }),
))

await check('auth', 'Auth health responds', async () => {
  const response = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key } })
  return { ok: response.ok, detail: `HTTP ${response.status}` }
})

await check('auth', 'E-mail sign-up enabled with confirmation', async () => {
  const settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json()
  return { ok: settings.external?.email === true && settings.mailer_autoconfirm === false }
})

await check(null, 'Public shop status readable', async () => {
  const shop = await client.rpc('get_shop_status')
  return { ok: !shop.error, detail: shop.error?.message ?? JSON.stringify(shop.data) }
})

await check('catalog', 'Anonymous catalogue search is refused', async () => {
  const anonSearch = await client.rpc('search_foods', { p_query: 'jogurt', p_limit: 5 })
  return { ok: anonSearch.error?.code === '42501', detail: anonSearch.error?.code ?? 'returned data' }
})

await check('catalog', 'Anonymous catalogue write is refused', async () => {
  const anonWrite = await client.from('foods').insert({ name: 'smoke', kind: 'food', base_unit: 'g', nutrients: {} })
  return { ok: Boolean(anonWrite.error), detail: anonWrite.error?.code ?? 'insert accepted!' }
})

for (const table of ['food_log_entries', 'workouts']) {
  await check('diary', `Anonymous ${table} read returns nothing`, async () => {
    const anonRead = await client.from(table).select('id').limit(1)
    const refused = anonRead.error?.code === '42501'
    return {
      ok: refused || (!anonRead.error && (anonRead.data ?? []).length === 0),
      detail: anonRead.error?.code ?? `${anonRead.data?.length ?? 0} rows`,
    }
  })
}

if (process.env.SMOKE_EMAIL && process.env.SMOKE_PASSWORD) {
  const signIn = await client.auth.signInWithPassword({ email: process.env.SMOKE_EMAIL, password: process.env.SMOKE_PASSWORD })
  await check('auth', 'Test account signs in', async () => ({ ok: !signIn.error, detail: signIn.error?.message ?? '' }))
  if (!signIn.error) {
    await check('catalog', 'Signed-in search returns at most 20 products', async () => {
      const search = await client.rpc('search_foods', { p_query: 'jogurt', p_limit: 20 })
      return { ok: !search.error && search.data.length <= 20, detail: `${search.data?.length ?? 0} rows` }
    })
    await check('catalog', 'Barcode lookup works', async () => {
      const barcode = await client.rpc('get_food_by_barcode', { p_barcode: '5449000000996' })
      return { ok: !barcode.error, detail: `${barcode.data?.length ?? 0} rows` }
    })
    await check('catalog', 'Signed-in user cannot change the managed catalogue', async () => {
      const write = await client.from('foods').update({ name: 'smoke' }).is('owner_id', null).select('id')
      return { ok: Boolean(write.error) || (write.data ?? []).length === 0, detail: write.error?.code ?? `${write.data?.length ?? 0} rows` }
    })
    await client.auth.signOut()
  }
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.ms} ms${r.detail ? `, ${r.detail}` : ''})`)
let healthy = results.every((r) => r.ok)

// ---------------------------------------------------------------------------
// Status page history
// ---------------------------------------------------------------------------

const token = process.env.STATUS_INGEST_TOKEN?.trim()
const runId = Number(process.env.GITHUB_RUN_ID)

/** One row per status page component: ok only when all its checks passed, latency of its slowest check. */
function componentResults() {
  const byComponent = new Map()
  for (const r of results.filter((result) => result.component)) {
    const current = byComponent.get(r.component) ?? { component: r.component, ok: true, latency_ms: 0, detail: null }
    current.latency_ms = Math.max(current.latency_ms, r.ms)
    if (!r.ok && current.ok) {
      current.ok = false
      current.detail = `${r.name}${r.detail ? `: ${r.detail}` : ''}`.slice(0, 200)
    }
    byComponent.set(r.component, current)
  }
  return [...byComponent.values()]
}

async function record(runIdToStore, checkedAt, components, source) {
  const { data, error } = await client.rpc('record_status_checks', {
    p_token: token,
    p_run_id: runIdToStore,
    p_checked_at: checkedAt,
    p_results: components,
    p_source: source,
  })
  if (error) throw new Error(`record_status_checks: ${error.code} ${error.message}`)
  return data
}

async function github(path) {
  const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
  })
  if (!response.ok) throw new Error(`GitHub API ${path}: HTTP ${response.status}`)
  return response.json()
}

/** Failed runs whose smoke step failed without storing a result mean the server was unreachable from outside. */
async function backfill() {
  const { workflow_id: workflowId } = await github(`/actions/runs/${runId}`)
  const since = new Date(Date.now() - BACKFILL_DAYS * 86_400_000).toISOString()
  const { workflow_runs: failed } = await github(
    `/actions/workflows/${workflowId}/runs?status=failure&per_page=20&created=${encodeURIComponent(`>=${since}`)}`,
  )
  let stored = 0
  for (const run of failed.filter((item) => item.id !== runId)) {
    const { jobs } = await github(`/actions/runs/${run.id}/jobs`)
    const smokeFailed = jobs.some((job) =>
      job.steps?.some((step) => step.name === SMOKE_STEP && ['failure', 'cancelled'].includes(step.conclusion)),
    )
    if (!smokeFailed) continue
    const components = ['auth', 'catalog', 'diary'].map((component) => ({ component, ok: false, detail: UNREACHABLE }))
    stored += await record(run.id, run.run_started_at ?? run.created_at, components, 'backfill')
  }
  return stored
}

if (token && Number.isSafeInteger(runId) && runId > 0) {
  let storedCurrentRun = false
  try {
    const stored = await record(runId, startedAt.toISOString(), componentResults(), 'smoke')
    console.log(`Status history: stored ${stored} component results for run ${runId}`)
    storedCurrentRun = true
  } catch (error) {
    // A run that cannot store its result is backfilled by the next successful run, so it must fail visibly.
    console.error(`Status history not stored: ${error instanceof Error ? error.message : error}`)
    healthy = false
  }
  if (storedCurrentRun && process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) {
    try {
      console.log(`Status history: backfilled ${await backfill()} results of unreachable runs`)
    } catch (error) {
      console.warn(`Status history backfill skipped: ${error instanceof Error ? error.message : error}`)
    }
  }
} else if (process.env.GITHUB_ACTIONS) {
  console.log('Status history: STATUS_INGEST_TOKEN not set, results not stored')
}

process.exit(healthy ? 0 : 1)
