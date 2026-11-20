import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import pg from 'pg'
import { createUser, deleteUser, must, type TestUser } from './env'

const DB_URL = process.env.SUPABASE_TEST_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const root = new URL('../../supabase/', import.meta.url)
const script = readFileSync(new URL('scripts/catalog_import.sql', root), 'utf8')
const fixture = readFileSync(new URL('tests/fixtures/off_raw_sample.jsonl', root), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as { id: number; data: { code: string; countries_tags?: string[] } })

// #38 / #41: the import pipeline on a small raw OFF sample. Catalogue changes run inside one
// transaction that is rolled back, so the shared local catalogue is untouched afterwards.
describe('catalogue import pipeline', () => {
  let db: pg.Client
  let runId: number
  let user: TestUser
  const czsk = fixture.filter((r) => r.data.countries_tags?.some((c) => c === 'en:czech-republic' || c === 'en:slovakia'))

  beforeAll(async () => {
    db = new pg.Client({ connectionString: DB_URL })
    await db.connect()
    await db.query(script)
    await db.query(`delete from food_import.food_products where id = any($1)`, [fixture.map((r) => r.id)])
    for (const row of fixture) await db.query(`insert into food_import.food_products (id, data) values ($1, $2)`, [row.id, row.data])
    const run = await db.query<{ id: string }>(
      `insert into food_import.import_runs (source_name, source_version, scope) values ('fixture', 'test', 'czsk') returning id`,
    )
    runId = Number(run.rows[0]!.id)
    user = await createUser('catalog')
  })

  afterAll(async () => {
    await db.query('rollback').catch(() => undefined)
    await db.query(`delete from food_import.import_runs where id = $1`, [runId])
    await db.query(`delete from food_import.food_products where id = any($1)`, [fixture.map((r) => r.id)])
    await db.end()
    await deleteUser(user)
  })

  const run = async () => (await db.query(`select * from food_import.import_runs where id = $1`, [runId])).rows[0]

  it('extracts CZ/SK products in resumable batches', async () => {
    await db.query(`call food_import.extract(${runId}, 5, 1)`)
    const partial = await run()
    expect(Number(partial.rows_scanned)).toBe(5)
    expect(partial.status).toBe('running')

    await db.query(`call food_import.extract(${runId}, 5)`)
    const done = await run()
    expect(done.status).toBe('extracted')
    expect(Number(done.rows_scanned)).toBe(fixture.length)
    expect(Number(done.rows_matched)).toBe(czsk.length)
    expect(czsk.length).toBeLessThan(fixture.length)
  })

  it('refuses to publish a catalogue that shrank, publishes with stable ids and rolls back', async () => {
    const code = czsk.find((r) => r.data.code === '20005832')!.data.code
    const before = (await db.query<{ id: string; nutrients: unknown }>(`select id, nutrients from public.foods where source = 'off' and source_ref = $1`, [code])).rows[0]!
    const [entry] = must(await user.client.rpc('log_food', { p_food_id: Number(before.id), p_meal: 'lunch', p_quantity: 100, p_days: ['2026-11-10'], p_client_request_id: randomUUID() }))
    const outsider = (await db.query<{ id: string }>(`select id from public.foods where source = 'off' and source_ref = '5449000000286'`)).rows[0]!

    await db.query('begin')
    await db.query('savepoint before_validate')
    const strict = (await db.query(`select food_import.validate($1) as r`, [runId])).rows[0].r
    expect(strict.status).toBe('failed')
    await db.query('rollback to savepoint before_validate')

    const report = (await db.query(`select food_import.validate($1, 0) as r`, [runId])).rows[0].r
    expect(report.status).toBe('validated')
    expect(report.accepted + report.rejected).toBe(czsk.length)

    const published = (await db.query(`select food_import.publish($1) as r`, [runId])).rows[0].r
    expect(published.updated).toBeGreaterThan(0)
    const after = (await db.query(`select id, retired_at from public.foods where source = 'off' and source_ref = $1`, [code])).rows[0]
    expect(after.id).toBe(before.id)
    expect(after.retired_at).toBeNull()
    // A product missing from the new dump is retired, never deleted, and drops out of search.
    const retired = (await db.query(`select retired_at from public.foods where id = $1`, [outsider.id])).rows[0]
    expect(retired.retired_at).not.toBeNull()
    const [{ energy_kcal }] = (await db.query(`select energy_kcal from public.food_log_entries where id = $1`, [entry!.id])).rows
    expect(Number(energy_kcal)).toBe(Number(entry!.energy_kcal))
    const units = await db.query(
      `select count(*) as bad from public.food_portions p join public.foods f on f.id = p.food_id
       where f.import_run_id = $1 and p.quantity <= 0`,
      [runId],
    )
    expect(Number(units.rows[0].bad)).toBe(0)

    const rolledBack = (await db.query(`select food_import.rollback($1) as r`, [runId])).rows[0].r
    expect(rolledBack.restored).toBeGreaterThan(0)
    const restored = (await db.query(`select id, retired_at, nutrients from public.foods where id = $1`, [outsider.id])).rows[0]
    expect(restored.retired_at).toBeNull()
    const original = (await db.query(`select nutrients from public.foods where id = $1`, [before.id])).rows[0]
    expect(original.nutrients).toEqual(before.nutrients)
    await db.query('rollback')
  })
})
