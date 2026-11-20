import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, createUser, deleteUser, must, sql, type TestUser } from './env'

interface Cart {
  items: { id: number }[]
  total_czk: number
}

const contact = { full_name: 'Jana Nováková', email: 'jana@example.test', phone: '', street: 'Dlouhá 1', city: 'Praha', postal_code: '110 00', country_code: 'CZ' }

// #45, #47, #48 shop flow; the sales switch stays off outside this suite.
describe('shop cart and orders', () => {
  let buyer: TestUser
  let other: TestUser
  let variantId: number
  let salesBefore: boolean

  beforeAll(async () => {
    ;[buyer, other] = await Promise.all([createUser('buyer'), createUser('buyer-other')])
    const [row] = await sql<{ sales_enabled: boolean }>(`select sales_enabled from public.shop_settings`)
    salesBefore = row!.sales_enabled
    const catalog = must(await anonClient().from('shop_catalog').select('slug, colors'))
    const colors = catalog[0]!.colors as unknown as { variants: { id: number; available: boolean }[] }[]
    variantId = colors.flatMap((c) => c.variants).find((v) => v.available)!.id
  })

  afterAll(async () => {
    await sql(`update public.shop_settings set sales_enabled = $1`, [salesBefore])
    await Promise.all([deleteUser(buyer), deleteUser(other)])
  })

  const cart = async () => must(await buyer.client.rpc('get_cart', {})) as unknown as Cart
  const order = (requestId: string, expected: number) =>
    buyer.client.rpc('place_order', { p_contact: contact, p_client_request_id: requestId, p_expected_total_czk: expected })

  it('shows the public catalogue and keeps carts private', async () => {
    must(await buyer.client.from('shop_cart_items').insert({ variant_id: variantId, quantity: 2 }).select())
    expect((await cart()).items).toHaveLength(1)
    expect(must(await other.client.from('shop_cart_items').select('id'))).toEqual([])
    expect((must(await other.client.rpc('get_cart', {})) as unknown as Cart).items).toEqual([])
  })

  it('rejects orders while sales are switched off', async () => {
    await sql(`update public.shop_settings set sales_enabled = false`)
    const result = await order(randomUUID(), (await cart()).total_czk)
    expect(result.error?.hint).toBe('sales_disabled')
    expect(must(await buyer.client.from('shop_orders').select('id'))).toEqual([])
  })

  it('places one cash-on-delivery order per request and checks the expected total', async () => {
    await sql(`update public.shop_settings set sales_enabled = true`)
    const total = (await cart()).total_czk
    expect((await order(randomUUID(), total - 1)).error?.hint).toBe('price_changed')

    const requestId = randomUUID()
    const placed = must(await order(requestId, total)) as unknown as { id: number; status: string; total_czk: number; payment_method: string }
    expect(placed).toMatchObject({ status: 'received', total_czk: total, payment_method: 'cod' })
    const retried = must(await order(requestId, total)) as unknown as { id: number }
    expect(retried.id).toBe(placed.id)
    expect((await cart()).items).toEqual([])
    expect(must(await buyer.client.from('shop_orders').select('id'))).toHaveLength(1)

    expect((await other.client.rpc('get_order', { p_order_id: placed.id })).data).toBeNull()
    const forged = await buyer.client.from('shop_orders').update({ status: 'delivered' }).eq('id', placed.id).select()
    expect(forged.data ?? []).toEqual([])
    expect((must(await buyer.client.rpc('get_order', { p_order_id: placed.id })) as unknown as { status: string }).status).toBe('received')

    const [queued] = await sql<{ count: string }>(`select count(*) from private.email_outbox where kind = 'order_confirmation' and payload ->> 'id' = $1`, [String(placed.id)])
    expect(Number(queued!.count)).toBe(1)
  })
})
