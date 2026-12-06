import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, createUser, deleteUser, must, sql, type TestUser } from './env'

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
    const colors = catalog[0]!.colors!
    variantId = colors.flatMap((c) => c.variants).find((v) => v.available)!.id
  })

  afterAll(async () => {
    await sql(`update public.shop_settings set sales_enabled = $1`, [salesBefore])
    await Promise.all([deleteUser(buyer), deleteUser(other)])
  })

  const cart = async () => must(await buyer.client.rpc('get_cart', {}))
  const order = (requestId: string, expected: number) =>
    buyer.client.rpc('place_order', { p_contact: contact, p_client_request_id: requestId, p_expected_total_czk: expected })

  it('shows the public catalogue and keeps carts private', async () => {
    must(await buyer.client.from('shop_cart_items').insert({ variant_id: variantId, quantity: 2 }).select())
    expect((await cart()).items).toHaveLength(1)
    expect(must(await other.client.from('shop_cart_items').select('id'))).toEqual([])
    expect(must(await other.client.rpc('get_cart', {})).items).toEqual([])
  })

  it('prices the cart only for an offered shipping and payment method, like an order', async () => {
    const quote = await cart()
    expect(quote.total_czk).toBe(quote.items_total_czk + quote.shipping_czk + quote.payment_fee_czk)
    expect((await buyer.client.rpc('get_cart', { p_shipping_method: 'teleport' })).error?.code).toBe('22023')
    expect((await buyer.client.rpc('get_cart', { p_payment_method: 'barter' })).error?.code).toBe('22023')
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
    const placed = must(await order(requestId, total))
    expect(placed).toMatchObject({ status: 'received', total_czk: total, payment_method: 'cod' })
    const retried = must(await order(requestId, total))
    expect(retried.id).toBe(placed.id)
    expect((await cart()).items).toEqual([])
    expect(must(await buyer.client.from('shop_orders').select('id'))).toHaveLength(1)

    expect((await other.client.rpc('get_order', { p_order_id: placed.id })).data).toBeNull()
    const forged = await buyer.client.from('shop_orders').update({ status: 'delivered' }).eq('id', placed.id).select()
    expect(forged.data ?? []).toEqual([])
    expect(must(await buyer.client.rpc('get_order', { p_order_id: placed.id }))?.status).toBe('received')

    const [queued] = await sql<{ count: string }>(`select count(*) from private.email_outbox where kind = 'order_confirmation' and payload ->> 'id' = $1`, [String(placed.id)])
    expect(Number(queued!.count)).toBe(1)
  })

  it('adds to the cart atomically, also from two tabs at once', async () => {
    const added = await Promise.all([1, 2].map(() => buyer.client.rpc('add_to_cart', { p_variant_id: variantId })))
    expect(added.map((r) => r.error)).toEqual([null, null])
    const quantity = async () => must(await buyer.client.from('shop_cart_items').select('quantity').eq('variant_id', variantId).single()).quantity
    expect(await quantity()).toBe(2)

    must(await buyer.client.from('shop_cart_items').update({ quantity: 10 }).eq('variant_id', variantId).select())
    expect((await buyer.client.rpc('add_to_cart', { p_variant_id: variantId })).error?.code).toBe('23514')
    expect(await quantity()).toBe(10)
    must(await buyer.client.from('shop_cart_items').delete().eq('variant_id', variantId).select())
  })
})

// Online withdrawal (14 days) and complaints (24 months) are security definer RPCs with their own ownership checks.
describe('shop withdrawals and complaints', () => {
  let buyer: TestUser
  let stranger: TestUser
  let itemId: number
  let orderId: number
  let salesBefore: boolean

  beforeAll(async () => {
    ;[buyer, stranger] = await Promise.all([createUser('returns'), createUser('returns-stranger')])
    const [row] = await sql<{ sales_enabled: boolean }>(`select sales_enabled from public.shop_settings`)
    salesBefore = row!.sales_enabled
    await sql(`update public.shop_settings set sales_enabled = true`)
    const catalog = must(await anonClient().from('shop_catalog').select('colors'))
    const variants = catalog.flatMap((p) => (p.colors ?? []).flatMap((c) => c.variants))
    must(await buyer.client.from('shop_cart_items').insert({ variant_id: variants.find((v) => v.available)!.id, quantity: 2 }).select())
    const placed = must(await buyer.client.rpc('place_order', { p_contact: contact, p_client_request_id: randomUUID() }))
    orderId = placed.id
    itemId = placed.items[0]!.id
    await sql(`update public.shop_orders set status = 'delivered', delivered_at = now() where id = $1`, [orderId])
  })

  afterAll(async () => {
    await sql(`update public.shop_settings set sales_enabled = $1`, [salesBefore])
    await Promise.all([deleteUser(buyer), deleteUser(stranger)])
  })

  const outbox = async (kind: string) =>
    Number((await sql<{ count: string }>(`select count(*) from private.email_outbox where kind = $1 and user_id = $2`, [kind, buyer.id]))[0]!.count)

  it('files one complaint per request, also for concurrent retries', async () => {
    const input = { p_order_item_id: itemId, p_description: 'Párá se šev na rukávu.', p_requested_resolution: 'repair' as const, p_client_request_id: randomUUID() }
    const [first, second] = await Promise.all([1, 2].map(() => buyer.client.rpc('submit_complaint', input).then(must)))
    expect(second!.complaint_number).toBe(first!.complaint_number)
    expect(must(await buyer.client.from('shop_complaints').select('id'))).toHaveLength(1)
    expect(await outbox('complaint_received')).toBe(1)

    expect((await stranger.client.rpc('submit_complaint', { ...input, p_client_request_id: randomUUID() })).error?.code).toBe('P0002')
    const foreignPhoto = await buyer.client.rpc('submit_complaint', { ...input, p_client_request_id: randomUUID(), p_photo_paths: [`${stranger.id}/x.jpg`] })
    expect(foreignPhoto.error?.code).toBe('42501')
  })

  it('records one withdrawal per request and never more pieces than were ordered', async () => {
    const input = { p_order_id: orderId, p_items: [{ order_item_id: itemId, quantity: 1 }], p_client_request_id: randomUUID() }
    const first = must(await buyer.client.rpc('submit_withdrawal', input))
    const retried = must(await buyer.client.rpc('submit_withdrawal', input))
    expect(retried.id).toBe(first.id)
    expect(await outbox('withdrawal_received')).toBe(1)

    must(await buyer.client.rpc('submit_withdrawal', { ...input, p_client_request_id: randomUUID() }))
    const tooMany = await buyer.client.rpc('submit_withdrawal', { ...input, p_client_request_id: randomUUID() })
    expect(tooMany.error?.code).toBe('22023')
    expect((await stranger.client.rpc('submit_withdrawal', { ...input, p_client_request_id: randomUUID() })).error?.code).toBe('P0002')
  })
})
