import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, befriend, createUser, deleteUser, must, sql, type TestUser } from './env'

// #28 / #33: the streak and other statistics reach only confirmed friends, and only while shared.
describe('sharing privacy', () => {
  let owner: TestUser
  let friend: TestUser
  let stranger: TestUser

  beforeAll(async () => {
    ;[owner, friend, stranger] = await Promise.all([createUser('owner'), createUser('friend'), createUser('stranger')])
    must(await owner.client.rpc('record_activity'))
    must(await owner.client.from('weight_entries').insert({ measured_on: '2026-11-01', weight_kg: 81.5 }).select())
    await befriend(owner, friend)
  })

  afterAll(async () => {
    await Promise.all([deleteUser(owner), deleteUser(friend), deleteUser(stranger)])
  })

  const snapshotFor = async (viewer: TestUser) => (await viewer.client.rpc('get_friend_snapshot', { p_user_id: owner.id })).data as Record<string, unknown> | null

  it('lets the owner read their own streak', async () => {
    const own = must(await owner.client.from('login_streaks').select('current_streak'))
    expect(own).toEqual([{ current_streak: 1 }])
    const streak = must(await owner.client.rpc('get_my_streak')) as { current_streak: number }
    expect(streak.current_streak).toBe(1)
  })

  it('never exposes the streak table or profile columns to other accounts', async () => {
    for (const viewer of [friend, stranger]) {
      expect(must(await viewer.client.from('login_streaks').select('*').eq('user_id', owner.id))).toEqual([])
      const direct = await viewer.client.from('profiles').select('current_streak' as '*').eq('id', owner.id)
      expect(direct.error).not.toBeNull()
    }
    const anon = anonClient()
    expect((await anon.from('login_streaks').select('*')).error).not.toBeNull()
    expect((await anon.rpc('get_friend_snapshot', { p_user_id: owner.id })).error).not.toBeNull()
    expect((await anon.from('profiles').select('id')).data ?? []).toEqual([])
  })

  it('hides everything from a stranger even when sharing is on', async () => {
    must(await owner.client.from('sharing_settings').update({ share_streak: true, share_weight: true }).eq('user_id', owner.id).select())
    expect(await snapshotFor(stranger)).toBeNull()
    const friends = must(await stranger.client.rpc('get_friends')) as unknown[]
    expect(friends).toEqual([])
  })

  it('shows a confirmed friend only the switched-on statistics', async () => {
    must(await owner.client.from('sharing_settings').update({ share_energy: false, share_macros: false }).eq('user_id', owner.id).select())
    const shared = await snapshotFor(friend)
    expect(shared).toMatchObject({ streak: { current: 1 }, weight: { weight_kg: 81.5 } })
    expect(shared).not.toHaveProperty('energy')
    expect(shared).not.toHaveProperty('macros')

    must(await owner.client.from('sharing_settings').update({ share_streak: false }).eq('user_id', owner.id).select())
    const afterOff = await snapshotFor(friend)
    expect(afterOff).not.toHaveProperty('streak')
    expect(afterOff).toHaveProperty('weight')
    const listed = (must(await friend.client.rpc('get_friends')) as { user_id: string }[]).find((f) => f.user_id === owner.id)
    expect(listed).toBeDefined()
    expect(listed).not.toHaveProperty('streak')
  })

  it('does not let another account change the owner sharing switches', async () => {
    const attempt = await friend.client.from('sharing_settings').update({ share_streak: true }).eq('user_id', owner.id).select()
    expect(attempt.data ?? []).toEqual([])
    const settings = must(await owner.client.from('sharing_settings').select('share_streak').eq('user_id', owner.id).single())
    expect(settings.share_streak).toBe(false)
  })

  it('blocks new friend requests from search, invite links and QR scans when the recipient opts out', async () => {
    const preference = () => owner.client.from('profile_details').select('allow_friend_requests').eq('user_id', owner.id).single()
    expect(must(await preference()).allow_friend_requests).toBe(true)

    const edit = (allow: boolean) => owner.client.from('profile_details')
      .update({ allow_friend_requests: allow }).eq('user_id', owner.id).select('allow_friend_requests').single()
    expect(must(await edit(false)).allow_friend_requests).toBe(false)

    const crossAccountEdit = await stranger.client.from('profile_details')
      .update({ allow_friend_requests: true }).eq('user_id', owner.id).select('allow_friend_requests')
    expect(crossAccountEdit.data ?? []).toEqual([])
    expect(must(await preference()).allow_friend_requests).toBe(false)

    const { invite_code } = must(await owner.client.from('profiles').select('invite_code').eq('id', owner.id).single())
    const attempts = await Promise.all([
      stranger.client.rpc('send_friend_request', { p_user_id: owner.id }),
      stranger.client.rpc('send_friend_request_by_invite_code', { p_invite_code: invite_code }),
      stranger.client.from('friend_requests').insert({ addressee_id: owner.id }),
    ])
    for (const attempt of attempts) {
      expect(attempt.error).toMatchObject({ code: '42501', hint: 'friend_requests_disabled' })
    }
    expect(must(await owner.client.rpc('get_friend_requests'))).toMatchObject({ received: [] })

    const outgoing = must(await owner.client.rpc('send_friend_request', { p_user_id: stranger.id }))
    expect(outgoing.status).toBe('pending')
    must(await owner.client.rpc('cancel_friend_request', { p_request_id: outgoing.id }))

    expect(must(await edit(true)).allow_friend_requests).toBe(true)
    const incoming = must(await stranger.client.rpc('send_friend_request', { p_user_id: owner.id }))
    expect(incoming.status).toBe('pending')
    must(await stranger.client.rpc('cancel_friend_request', { p_request_id: incoming.id }))
  })

  it('shows a friend the target the owner sees, also before the first target takes effect', async () => {
    await sql('delete from public.nutrition_targets where user_id = $1', [owner.id])
    must(await owner.client.from('nutrition_targets').insert({ effective_from: '2099-01-01', energy_kcal: 2100, protein_g: 130, carbs_g: 230, fat_g: 70, water_ml: 2500, source: 'manual' }).select())
    must(await owner.client.from('sharing_settings').update({ share_energy: true, share_macros: true }).eq('user_id', owner.id).select())
    try {
      expect(must(await owner.client.rpc('get_diary_day', {})).target).toMatchObject({ energy_kcal: 2100, protein_g: 130 })
      expect(await snapshotFor(friend)).toMatchObject({ energy: { target_kcal: 2100 }, macros: { target_protein_g: 130 } })
    } finally {
      must(await owner.client.from('sharing_settings').update({ share_energy: false, share_macros: false }).eq('user_id', owner.id).select())
    }
  })

  it('cuts off access when the friendship ends', async () => {
    must(await owner.client.from('sharing_settings').update({ share_streak: true }).eq('user_id', owner.id).select())
    expect(await snapshotFor(friend)).toHaveProperty('streak')
    expect(must(await friend.client.rpc('remove_friend', { p_user_id: owner.id }))).toBe(true)
    expect(await snapshotFor(friend)).toBeNull()
    expect(must(await friend.client.rpc('get_friends'))).toEqual([])
  })
})
