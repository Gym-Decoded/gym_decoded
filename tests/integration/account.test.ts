import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { admin, anonClient, befriend, createUser, deleteUser, must, sql, tokenClient, type TestUser } from './env'

// #7, #17, #43, #44, #46 settings persisted per account.
describe('settings, consent and reminders', () => {
  let user: TestUser
  let other: TestUser

  beforeAll(async () => {
    ;[user, other] = await Promise.all([createUser('settings'), createUser('settings-other')])
  })

  afterAll(async () => {
    await Promise.all([deleteUser(user), deleteUser(other)])
  })

  it('enforces a unique handle in the database (#17)', async () => {
    const [{ username }] = must(await other.client.from('profiles').select('username').eq('id', other.id))
    const taken = await user.client.from('profiles').update({ username }).eq('id', user.id)
    expect(taken.error?.code).toBe('23505')
    const bad = await user.client.from('profiles').update({ username: 'Bad Name!' }).eq('id', user.id)
    expect(bad.error).not.toBeNull()
    // Handles are 3–7 characters; sign-up shortens long e-mail names to fit.
    expect(username.length).toBeLessThanOrEqual(7)
    const tooLong = await user.client.from('profiles').update({ username: 'abcdefgh' }).eq('id', user.id)
    expect(tooLong.error?.code).toBe('23514')
    const tooShort = await user.client.from('profiles').update({ username: 'ab' }).eq('id', user.id)
    expect(tooShort.error?.code).toBe('23514')
  })

  it('moderates profile names and enforces the cooldown on concurrent edits', async () => {
    const profile = user.client.from('profiles')
    const blockedTag = await profile.update({ username: '4dm1n' }).eq('id', user.id)
    expect(blockedTag.error?.hint).toBe('username_blocked')
    const blockedName = await profile.update({ display_name: 'P.Í.Č.A' }).eq('id', user.id)
    expect(blockedName.error?.hint).toBe('display_name_blocked')

    const names = ['Hana Špíčková', 'Eliška Veselá']
    const edits = await Promise.all(names.map(display_name =>
      profile.update({ display_name }).eq('id', user.id).select('display_name').single(),
    ))
    expect(edits.map(result => result.status).sort()).toEqual([200, 429])
    const saved = must(await profile.select('display_name').eq('id', user.id).single())
    expect(names).toContain(saved.display_name)

    const unchanged = await profile.update(saved).eq('id', user.id).select('display_name').single()
    expect(must(unchanged)).toEqual(saved)
    const otherEdit = await other.client.from('profiles').update({ display_name: 'Petr' }).eq('id', other.id)
    expect(otherEdit.error).toBeNull()

    await sql("update private.profile_name_changes set changed_at = now() - interval '31 seconds' where user_id = $1", [user.id])
    const afterCooldown = await profile.update({ display_name: '' }).eq('id', user.id).select('display_name').single()
    expect(must(afterCooldown).display_name).toBe('')
  })

  it('assigns a safe tag and name when signup metadata or e-mail produced a blocked name', async () => {
    const { data, error } = await admin.auth.admin.createUser({
      email: `admin.${randomUUID()}@example.test`,
      password: `Test-${randomUUID()}`,
      email_confirm: true,
      user_metadata: { display_name: 'Gym Decoded podpora' },
    })
    if (error) throw error
    const created = data.user
    try {
      const card = must(await admin.from('profiles').select('username, display_name').eq('id', created.id).single())
      expect(card.username).toMatch(/^u[a-z0-9]{6}$/)
      expect(card.display_name).toBe('')
    } finally {
      await admin.auth.admin.deleteUser(created.id)
    }
  })

  it('rejects an unknown time zone and keeps the profile private (#17)', async () => {
    const tz = await user.client.from('profile_details').update({ timezone: 'Mars/Olympus' }).eq('user_id', user.id)
    expect(tz.error).not.toBeNull()
    expect(must(await other.client.from('profile_details').select('user_id').eq('user_id', user.id))).toEqual([])
  })

  it('uses body data for recommendations only with consent, which can be revoked (#44)', async () => {
    must(await user.client.from('profile_details').update({ sex: 'female', age_years: 30, height_cm: 168, activity_level: 'active', goals: ['build_muscle'] }).eq('user_id', user.id).select())
    must(await user.client.from('weight_entries').insert({ measured_on: '2026-11-01', weight_kg: 62 }).select())

    const without = await user.client.rpc('suggest_nutrition_targets')
    expect(without.error?.code).toBe('42501')

    must(await user.client.from('consent_events').insert({ kind: 'personalization', granted: true, source: 'settings' }).select())
    const suggestion = must(await user.client.rpc('suggest_nutrition_targets')) as { energy_kcal: number }
    expect(suggestion.energy_kcal).toBeGreaterThan(1200)
    expect(must(await user.client.from('my_consents').select('kind, granted').eq('kind', 'personalization'))).toEqual([{ kind: 'personalization', granted: true }])

    must(await user.client.from('consent_events').insert({ kind: 'personalization', granted: false, source: 'settings' }).select())
    expect((await user.client.rpc('suggest_nutrition_targets')).error?.code).toBe('42501')
    const details = must(await user.client.from('profile_details').select('personalization_consent').eq('user_id', user.id).single())
    expect(details.personalization_consent).toBe(false)

    const forged = await user.client.from('profile_details').update({ personalization_consent: true } as never).eq('user_id', user.id)
    expect(forged.error).not.toBeNull()
    // Consent does not touch community sharing.
    const sharing = must(await user.client.from('sharing_settings').select('share_weight, share_energy, share_macros, share_streak').eq('user_id', user.id).single())
    expect(sharing).toEqual({ share_weight: true, share_energy: true, share_macros: true, share_streak: true })
  })

  it('stores reminders per account and schedules them in local time without duplicates (#43)', async () => {
    const reminders = must(await user.client.from('reminders').select('id, kind, enabled, times, weekdays'))
    expect(reminders.map((r) => r.kind).sort()).toEqual(['daily_check', 'meal', 'meal', 'meal', 'meal', 'water', 'workout'])
    const check = reminders.find((r) => r.kind === 'daily_check')!
    must(await user.client.from('profile_details').update({ timezone: 'America/New_York' }).eq('user_id', user.id).select())
    must(await user.client.from('reminders').update({ enabled: true, times: ['21:00'], weekdays: [1, 2, 3, 4, 5, 6, 7] }).eq('id', check.id).select())

    expect(must(await other.client.from('reminders').select('id').eq('id', check.id))).toEqual([])
    const foreign = await other.client.from('reminders').update({ enabled: false }).eq('id', check.id).select()
    expect(foreign.data ?? []).toEqual([])

    // 21:02 in New York (EST, UTC-5) is 02:02 UTC the next day.
    const due = must(await admin.rpc('claim_due_reminders', { p_now: '2026-11-21T02:02:00Z' }))
    expect(due.filter((r) => r.user_id === user.id).map((r) => r.kind)).toEqual(['daily_check'])
    const again = must(await admin.rpc('claim_due_reminders', { p_now: '2026-11-21T02:03:00Z' }))
    expect(again.filter((r) => r.user_id === user.id)).toEqual([])
    // The same wall-clock time in Prague is not due for a New York user.
    const prague = must(await admin.rpc('claim_due_reminders', { p_now: '2026-11-22T20:02:00Z' }))
    expect(prague.filter((r) => r.user_id === user.id)).toEqual([])

    must(await user.client.from('reminders').update({ enabled: false }).eq('id', check.id).select())
    const off = must(await admin.rpc('claim_due_reminders', { p_now: '2026-11-23T02:02:00Z' }))
    expect(off.filter((r) => r.user_id === user.id)).toEqual([])

    expect((await user.client.rpc('claim_due_reminders', {})).error).not.toBeNull()
  })

  it('keeps a delivery address private to its owner (#46)', async () => {
    const saved = must(
      await user.client
        .from('shipping_addresses')
        .insert({ full_name: 'Jana Nováková', email: 'jana@example.test', street: 'Dlouhá 1', city: 'Praha', postal_code: '110 00', country_code: 'CZ', is_default: true })
        .select()
        .single(),
    )
    const invalid = await user.client.from('shipping_addresses').update({ postal_code: '1100' }).eq('id', saved.id)
    expect(invalid.error).not.toBeNull()
    expect(must(await other.client.from('shipping_addresses').select('id').eq('id', saved.id))).toEqual([])
    expect((await anonClient().from('shipping_addresses').select('id')).data ?? []).toEqual([])
  })
})

// Profile, legal acceptance and the end of onboarding are each written in one transaction.
describe('profile writes and onboarding', () => {
  let user: TestUser

  beforeAll(async () => {
    user = await createUser('profile')
  })

  afterAll(async () => {
    await deleteUser(user)
  })

  it('saves the card and details together or not at all', async () => {
    const before = must(await user.client.from('profiles').select('username').eq('id', user.id).single())
    const failed = await user.client.rpc('save_profile', { p_profile: { username: 'newtag' }, p_details: { age_years: 5 } })
    expect(failed.error?.code).toBe('23514')
    expect(must(await user.client.from('profiles').select('username').eq('id', user.id).single())).toEqual(before)

    const saved = must(
      await user.client.rpc('save_profile', {
        p_profile: { username: 'newtag', display_name: 'Nová' },
        p_details: { goals: ['improve_diet'], height_cm: 170, personalization_consent: true },
      }),
    )
    expect(saved.profile).toMatchObject({ username: 'newtag', display_name: 'Nová' })
    // Keys outside the editable columns are ignored; consent changes only through consent_events.
    expect(saved.details).toMatchObject({ goals: ['improve_diet'], height_cm: 170, personalization_consent: false })

    const partial = must(await user.client.rpc('save_profile', { p_details: { age_years: 31 } }))
    expect(partial.details).toMatchObject({ goals: ['improve_diet'], height_cm: 170, age_years: 31 })
  })

  it('records the current legal documents once', async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      expect((await user.client.rpc('accept_current_legal_documents', { p_source: 'onboarding' })).error).toBeNull()
    }
    const events = must(await user.client.from('consent_events').select('kind').in('kind', ['terms', 'privacy']))
    expect(events.map((e) => e.kind).sort()).toEqual(['privacy', 'terms'])
  })

  it('applies the shown plan and completes onboarding at the server time', async () => {
    const target = { energy_kcal: 2100, protein_g: 140, carbs_g: 230, fat_g: 70, water_ml: 2400 }
    const done = must(await user.client.rpc('complete_onboarding', { p_effective_from: '2026-12-01', p_target_source: 'manual', p_target: target }))
    expect(done.onboarding_completed_at).not.toBeNull()
    expect(must(await user.client.rpc('get_nutrition_target', { p_day: '2026-12-02' }))).toMatchObject({ ...target, source: 'manual' })

    const again = must(await user.client.rpc('complete_onboarding', { p_effective_from: '2026-12-01' }))
    expect(again.onboarding_completed_at).toBe(done.onboarding_completed_at)
  })
})

// #32: portable export and complete, verified deletion.
describe('data export and account deletion', () => {
  let user: TestUser
  let friend: TestUser
  const avatarPath = (id: string) => `${id}/nested/avatar.png`

  beforeAll(async () => {
    ;[user, friend] = await Promise.all([createUser('leaver'), createUser('leaver-friend')])
    await befriend(user, friend)
    must(await user.client.from('weight_entries').insert({ measured_on: '2026-11-02', weight_kg: 90 }).select())
    must(await friend.client.from('weight_entries').insert({ measured_on: '2026-11-02', weight_kg: 70 }).select())
    must(await user.client.rpc('record_activity'))
  })

  afterAll(async () => {
    const paths = [user?.id, friend?.id].filter((id): id is string => Boolean(id)).map(avatarPath)
    if (paths.length) await admin.storage.from('avatars').remove(paths)
    await Promise.all([deleteUser(user), deleteUser(friend)])
  })

  it('exports own data without other people’s private data', async () => {
    const data = must(await user.client.rpc('export_my_data')) as Record<string, unknown>
    expect(data.user_id).toBe(user.id)
    expect((data.weight_entries as { weight_kg: number }[]).map((w) => Number(w.weight_kg))).toEqual([90])
    const friends = data.friends as Record<string, unknown>[]
    expect(friends).toHaveLength(1)
    expect(Object.keys(friends[0]!).sort()).toEqual(['created_at', 'direction', 'display_name', 'responded_at', 'status', 'username'])
    expect(JSON.stringify(data)).not.toContain(friend.id)
    expect((await anonClient().rpc('export_my_data')).error).not.toBeNull()
  })

  it('requires the confirmation text', async () => {
    const result = await user.client.rpc('delete_my_account', { p_confirmation: 'smazat' })
    expect(result.error?.code).toBe('22023')
  })

  it('requires a recent sign-in in a session that is still active', async () => {
    expect((await anonClient().rpc('delete_my_account', { p_confirmation: 'SMAZAT' })).error?.code).toBe('42501')

    const stale = await createUser('leaver-stale')
    const revoked = await createUser('leaver-revoked')
    try {
      // The amr timestamp in a refreshed token is the time of the original sign-in.
      const { session } = (await stale.client.auth.getSession()).data
      const sessionId = JSON.parse(Buffer.from(session!.access_token.split('.')[1]!, 'base64url').toString()).session_id
      await sql(`update auth.mfa_amr_claims set created_at = now() - interval '1 hour', updated_at = now() - interval '1 hour' where session_id = $1`, [sessionId])
      must(await stale.client.auth.refreshSession())
      const late = await stale.client.rpc('delete_my_account', { p_confirmation: 'SMAZAT' })
      expect(late.error).toMatchObject({ code: '42501', hint: 'reauthenticate', message: 'Recent sign-in required' })

      const token = (await revoked.client.auth.getSession()).data.session!.access_token
      expect((await admin.auth.admin.signOut(token, 'local')).error).toBeNull()
      const signedOut = await tokenClient(token).rpc('delete_my_account', { p_confirmation: 'SMAZAT' })
      expect(signedOut.error).toMatchObject({ code: '42501', hint: 'reauthenticate', message: 'Active sign-in required' })

      for (const account of [stale, revoked]) {
        expect((await admin.auth.admin.getUserById(account.id)).data.user).not.toBeNull()
      }
    } finally {
      await Promise.all([deleteUser(stale), deleteUser(revoked)])
    }
  })

  it('deletes the account, workouts and private rows and releases the handle after its files are removed', async () => {
    const [{ count: foodsBefore }] = await sql<{ count: string }>(`select count(*) from public.foods where owner_id is null`)
    const { username, invite_code } = must(await user.client.from('profiles').select('username, invite_code').eq('id', user.id).single())
    expect(must(await friend.client.rpc('redeem_referral_code', { p_code: invite_code }))).toBe(true)

    const exercise = must(await user.client.rpc('search_exercises', { p_limit: 100 })).find((row) => row.kind === 'strength')!
    const workout = must(await user.client.rpc('save_workout', {
      p_workout_id: null as unknown as number,
      p_name: 'Trénink ke smazání',
      p_exercises: [{ exercise_id: exercise.id, sets: 1 }],
    }))
    const session = must(await user.client.rpc('start_workout_session', { p_workout_id: workout })) as { exercises: { id: number }[] }
    must(await user.client.rpc('log_workout_set', { p_session_exercise_id: session.exercises[0]!.id, p_load_kg: 30, p_reps: 5, p_set_number: 1 }))
    await sql('insert into private.email_outbox (kind, to_email, user_id) values ($1, $2, $3)', ['test', user.email, user.id])

    const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKZ0AAAAASUVORK5CYII=', 'base64')
    for (const account of [user, friend]) {
      must(await account.client.storage.from('avatars').upload(avatarPath(account.id), image, { contentType: 'image/png' }))
    }
    const files = must(await user.client.rpc('get_my_account_files'))
    expect(files).toEqual([{ bucket_id: 'avatars', name: avatarPath(user.id) }])
    expect((await user.client.rpc('delete_my_account', { p_confirmation: 'SMAZAT' })).error?.hint).toBe('storage_not_empty')
    expect(must(await user.client.from('workouts').select('id'))).toEqual([{ id: workout }])

    const refreshToken = (await user.client.auth.getSession()).data.session!.refresh_token
    must(await user.client.storage.from('avatars').remove(files.map((file) => file.name)))
    must(await user.client.rpc('delete_my_account', { p_confirmation: 'SMAZAT' }))

    expect((await admin.auth.admin.getUserById(user.id)).data.user).toBeNull()
    const [leftovers] = await sql<{ rows: string }>(
      `select (select count(*) from public.profiles where id = $1) + (select count(*) from public.weight_entries where user_id = $1)
            + (select count(*) from public.friend_requests where $1 in (requester_id, addressee_id))
            + (select count(*) from public.login_streaks where user_id = $1)
            + (select count(*) from public.workouts where user_id = $1)
            + (select count(*) from public.workout_exercises where user_id = $1)
            + (select count(*) from public.workout_sessions where user_id = $1)
            + (select count(*) from public.workout_session_exercises where user_id = $1)
            + (select count(*) from public.workout_sets where user_id = $1)
            + (select count(*) from private.email_outbox where to_email = $2)
            + (select count(*) from auth.sessions where user_id = $1) as rows`,
      [user.id, user.email],
    )
    expect(Number(leftovers!.rows)).toBe(0)
    const refreshed = await anonClient().auth.refreshSession({ refresh_token: refreshToken })
    expect(refreshed.error).not.toBeNull()
    expect(must(await friend.client.rpc('get_friends'))).toEqual([])
    expect(must(await friend.client.from('profile_details').select('referral_code, referred_by').single())).toEqual({ referral_code: null, referred_by: null })
    expect(must(await friend.client.from('profiles').update({ username }).eq('id', friend.id).select('username').single())).toEqual({ username })
    expect(must(await friend.client.rpc('get_my_account_files'))).toEqual([{ bucket_id: 'avatars', name: avatarPath(friend.id) }])
    const [{ count: foodsAfter }] = await sql<{ count: string }>(`select count(*) from public.foods where owner_id is null`)
    expect(foodsAfter).toBe(foodsBefore)
  })
})
