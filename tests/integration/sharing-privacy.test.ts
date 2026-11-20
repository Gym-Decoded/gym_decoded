import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, befriend, createUser, deleteUser, must, type TestUser } from './env'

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

  it('cuts off access when the friendship ends', async () => {
    must(await owner.client.from('sharing_settings').update({ share_streak: true }).eq('user_id', owner.id).select())
    expect(await snapshotFor(friend)).toHaveProperty('streak')
    expect(must(await friend.client.rpc('remove_friend', { p_user_id: owner.id }))).toBe(true)
    expect(await snapshotFor(friend)).toBeNull()
    expect(must(await friend.client.rpc('get_friends'))).toEqual([])
  })
})
