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

  it('upgrades medals from the owner history and shares only earned tiers after opt-in', async () => {
    const mine = async (viewer: TestUser) => must(await viewer.client.rpc('get_my_achievements'))
    const share = (value: boolean) => owner.client.from('sharing_settings')
      .update({ share_achievements: value }).eq('user_id', owner.id).select('share_achievements').single()
    const settings = must(await owner.client.from('sharing_settings').select('share_achievements').single())
    expect(settings.share_achievements).toBe(false)

    await sql(`
      insert into public.workout_sessions (user_id, name, status, performed_on, ended_at) values
        ($1, 'Dokončený', 'completed', current_date - 1, now() - interval '1 day'),
        ($1, 'Rozpracovaný', 'in_progress', current_date, null),
        ($1, 'Nedokončený', 'aborted', current_date, now())
    `, [owner.id])
    await sql(`
      insert into public.food_log_entries (user_id, logged_on, meal, name, kind, nutrients) values
        ($1, current_date - 7, 'lunch', 'Oběd', 'food', '{"energy-kcal": 300}'),
        ($1, current_date - 7, 'dinner', 'Večeře', 'food', '{"energy-kcal": 200}'),
        ($1, current_date - 6, 'snack', 'Voda', 'drink', '{"energy-kcal": 0}'),
        ($1, current_date + 7, 'lunch', 'Plán', 'food', '{"energy-kcal": 300}')
    `, [owner.id])
    await sql('update public.login_streaks set longest_streak = 8 where user_id = $1', [owner.id])

    expect(await mine(owner)).toEqual(expect.arrayContaining([
      { achievement_id: 'workout', progress: 1, milestones: [1, 10, 50, 150], tier: 1 },
      { achievement_id: 'diary', progress: 1, milestones: [1, 7, 30, 100], tier: 1 },
      { achievement_id: 'streak', progress: 8, milestones: [7, 30, 90, 365], tier: 1 },
    ]))
    expect((await mine(friend)).every((badge) => badge.progress === 0)).toBe(true)
    expect((await anonClient().rpc('get_my_achievements')).error).not.toBeNull()
    expect(await snapshotFor(friend)).not.toHaveProperty('achievements')

    try {
      expect(must(await share(true)).share_achievements).toBe(true)
      const earned = [{ id: 'diary', tier: 1 }, { id: 'streak', tier: 1 }, { id: 'workout', tier: 1 }]
      expect((await snapshotFor(friend))?.achievements).toEqual(earned)
      expect(must(await owner.client.rpc('preview_my_sharing'))).toMatchObject({ achievements: earned })
      expect(must(await friend.client.rpc('get_friends'))).toEqual([
        expect.objectContaining({ user_id: owner.id, achievements: earned }),
      ])
      expect(await snapshotFor(stranger)).toBeNull()
      const otherWrite = await friend.client.from('sharing_settings').update({ share_achievements: false }).eq('user_id', owner.id).select()
      expect(otherWrite.data ?? []).toEqual([])

      await sql(`
        insert into public.workout_sessions (user_id, name, status, performed_on, ended_at)
        select $1, 'Dokončený', 'completed', current_date - n, now() - make_interval(days => n)
        from generate_series(1, 150) n
      `, [owner.id])
      await sql(`
        insert into public.food_log_entries (user_id, logged_on, meal, name, kind, nutrients)
        select $1, current_date - n, 'lunch', 'Oběd', 'food', '{"energy-kcal": 300}'
        from generate_series(1, 30) n
      `, [owner.id])
      await sql('update public.login_streaks set longest_streak = 30 where user_id = $1', [owner.id])
      expect(await mine(owner)).toEqual(expect.arrayContaining([
        { achievement_id: 'workout', progress: 150, milestones: [1, 10, 50, 150], tier: 4 },
        { achievement_id: 'diary', progress: 30, milestones: [1, 7, 30, 100], tier: 3 },
        { achievement_id: 'streak', progress: 30, milestones: [7, 30, 90, 365], tier: 2 },
      ]))
      expect((await snapshotFor(friend))?.achievements).toEqual([
        { id: 'diary', tier: 3 }, { id: 'streak', tier: 2 }, { id: 'workout', tier: 4 },
      ])
    } finally {
      must(await share(false))
    }

    expect(await snapshotFor(friend)).not.toHaveProperty('achievements')
    expect(await mine(owner)).toContainEqual({ achievement_id: 'workout', progress: 150, milestones: [1, 10, 50, 150], tier: 4 })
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
