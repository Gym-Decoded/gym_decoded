import { expect, test } from '@playwright/test'
import { login, readyUser, sql } from './helpers'

test.describe('diary flows persist after reload (#11, #12, #15, #16)', () => {
  test('logs a catalogue food and a drink that counts as water', async ({ page }) => {
    const [food] = await sql<{ name: string }>(
      `select name from public.foods where source = 'off' and kind = 'food' and retired_at is null and char_length(name) between 6 and 40 order by id limit 1`,
    )
    const user = await readyUser('diary-e2e')
    await login(page, user)

    await page.goto('/zapis/jidlo?cast=lunch')
    await page.getByRole('searchbox').fill(food!.name)
    await page.getByRole('link', { name: new RegExp(food!.name.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText(food!.name.slice(0, 10))
    await page.getByRole('button', { name: 'Přidat do deníku' }).click()
    await expect(page).toHaveURL(/\/denik/)
    await expect(page.getByText('Jídlo zapsáno', { exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Oběd' }).getByText(food!.name).first()).toBeVisible()

    await page.reload()
    await expect(page.getByText(food!.name).first()).toBeVisible()

    await page.goto('/zapis/jidlo?cast=breakfast')
    await expect(page.getByRole('tab', { name: /Pití/ })).toHaveCount(0)
    await page.getByRole('searchbox').fill('Voda')
    await page.getByRole('link', { name: /^Voda/ }).first().click()
    await page.getByRole('button', { name: 'Přidat do deníku' }).click()
    await expect(page).toHaveURL(/\/denik/)
    await page.reload()
    await expect(page.getByText(/250\s*ml/).first()).toBeVisible()

    const rows = await sql<{ n: string }>(`select count(*) as n from public.food_log_entries where user_id = $1`, [user.id])
    expect(Number(rows[0]!.n)).toBe(2)
  })

  test('quick-logs water into the selected day and the meal for the current hour', async ({ page }) => {
    const user = await readyUser('quick-water-e2e')
    const day = '2026-01-21'
    const clockDay = '2026-01-22'
    // Vue uses Date.now() to distinguish clicks from listeners attached during the same event.
    await page.clock.install({ time: new Date(`${clockDay}T10:00:00+01:00`) })
    await login(page, user, `/denik?den=${day}`)

    const buttons = page.getByRole('group', { name: 'Přidat vodu' })
    const notices = page.getByRole('status').filter({ hasText: 'Voda zapsána' })
    const entries = [
      { time: '10:59', meal: 'Snídaně', amount: 100 },
      { time: '11:00', meal: 'Oběd', amount: 250 },
      { time: '17:00', meal: 'Večeře', amount: 500 },
    ]

    for (const { time, meal, amount } of entries) {
      await page.clock.setSystemTime(new Date(`${clockDay}T${time}:00+01:00`))
      await buttons.getByRole('button', { name: `+${amount} ml`, exact: true }).click()
      const section = page.getByRole('region', { name: meal })
      await expect(section.getByText('Voda', { exact: true })).toBeVisible()
      await expect(section.getByText(`${amount} ml`, { exact: true })).toBeVisible()
      await expect(notices.getByText(`${amount} ml`, { exact: true })).toBeVisible()
    }

    const total = page.getByText('0,85 / 2,5 l', { exact: true })
    await expect(total).toBeVisible()

    const breakfast = page.getByRole('region', { name: 'Snídaně' })
    const water = breakfast.getByRole('button', { name: /^Voda/ })
    await water.click()
    await breakfast.getByRole('button', { name: 'Smazat Voda' }).click()
    await expect(water).toBeHidden()
    const undo = page.getByRole('status').filter({ hasText: '„Voda“ smazáno' }).getByRole('button', { name: 'Vrátit zpět' })
    await undo.click()
    await expect(undo).toBeHidden()
    await expect(water).toBeVisible()

    await page.reload()
    await expect(water).toBeVisible()
    await expect(total).toBeVisible()
  })

  test('records a weight with a decimal comma and keeps it in the history', async ({ page }) => {
    const user = await readyUser('weight-e2e')
    await login(page, user, '/zapis/vaha')
    await page.getByRole('textbox', { name: 'Hmotnost' }).fill('80,5')
    await page.getByRole('button', { name: 'Uložit' }).click()
    const history = page.getByRole('region', { name: 'Historie' }).or(page.locator('[aria-labelledby="weight-history"]'))
    await expect(history.getByText('80,5').first()).toBeVisible()
    await page.reload()
    await expect(page.getByText('80,5').first()).toBeVisible()
    const rows = await sql<{ weight_kg: string }>(`select weight_kg from public.weight_entries where user_id = $1`, [user.id])
    expect(rows.map((r) => Number(r.weight_kg))).toEqual([80.5])
  })

  test('logs a basic food and displays only available micronutrients in the diary', async ({ page }) => {
    const user = await readyUser('basic-food-e2e')
    await page.route('https://images.openfoodfacts.org/**', (route) =>
      route.fulfill({ path: 'src/assets/onboarding/photo-food.webp' }),
    )
    await login(page, user, '/zapis/jidlo?cast=breakfast')
    await page.getByRole('searchbox').fill('banan')
    const banana = page.getByRole('link', { name: 'Banán', exact: true })
    await expect(banana.locator('img')).toHaveAttribute('src', /^https:\/\/images\.openfoodfacts\.org\//)
    await banana.click()
    await expect(page.getByRole('row', { name: /Vitamin C/ })).toContainText('7,16 mg')
    await page.getByRole('button', { name: 'Přidat do deníku' }).click()
    await expect(page).toHaveURL(/\/denik/)
    const breakfastPhoto = page.getByRole('region', { name: 'Snídaně' }).getByRole('button', { name: /^Banán/ }).locator('img')
    await expect(breakfastPhoto).toHaveAttribute('src', /^https:\/\/images\.openfoodfacts\.org\//)
    await page.getByRole('button', { name: 'Zobrazit podrobnosti' }).click()
    const vitamin = page.getByText('Vitamin C', { exact: true }).locator('..')
    await expect(vitamin).toContainText('7,16 mg')
    await expect(vitamin.getByRole('progressbar')).toHaveCount(0)
    await expect(page.getByText('Vitamin B12', { exact: true })).toHaveCount(0)

    await page.unroute('https://images.openfoodfacts.org/**')
    await page.route('https://images.openfoodfacts.org/**', (route) => route.fulfill({ status: 404 }))
    const failedPhoto = page.waitForResponse((response) => response.url().startsWith('https://images.openfoodfacts.org/') && response.status() === 404)
    await page.reload()
    await breakfastPhoto.scrollIntoViewIfNeeded()
    await failedPhoto
    await expect(breakfastPhoto).toHaveClass(/food-image--placeholder/)
    await expect.poll(() => breakfastPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  })

  test('picks any day from the diary calendar and logs into it from the quick log popup', async ({ page }) => {
    const user = await readyUser('diary-calendar-e2e')
    await login(page, user)
    await expect(page.getByRole('button', { name: 'Zapsat', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Zápis', exact: true })).toHaveCount(0)

    const picker = page.getByRole('heading', { level: 1 }).getByRole('button')
    await picker.click()
    await expect(picker).toHaveAttribute('aria-expanded', 'true')
    const calendar = page.getByRole('region', { name: 'Kalendář deníku' })
    await calendar.getByRole('button', { name: 'Předchozí měsíc' }).click()
    await calendar.getByRole('button', { name: /^\S+ 15\. / }).click()
    await expect(calendar).toBeHidden()
    await expect(page).toHaveURL(/den=\d{4}-\d{2}-15/)
    const day = new URL(page.url()).searchParams.get('den')

    await page.getByRole('button', { name: 'Přidat jídlo: Oběd' }).click()
    const sheet = page.getByRole('dialog', { name: 'Rychlý zápis' })
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Čárový kód' })).toBeVisible()
    await sheet.getByRole('button', { name: 'Zapsat jídlo' }).click()
    await expect(page).toHaveURL(/\/zapis\/jidlo\?/)
    const query = new URL(page.url()).searchParams
    expect([query.get('den'), query.get('cast')]).toEqual([day, 'lunch'])

    await page.goto('/denik')
    await page.getByRole('region', { name: 'Pohybová aktivita' }).getByRole('button', { name: '+ Přidat trénink' }).click()
    await expect(page).toHaveURL(/\/trenink$/)
  })

  test('selects a day from the week circles and returns home from settings', async ({ page, isMobile }) => {
    const user = await readyUser('diary-week-e2e')
    await login(page, user)
    const week = page.getByRole('list', { name: 'Přihlášení v týdnu' })
    const pressed = week.getByRole('button', { pressed: true })
    await expect(pressed).toHaveCount(1)
    const otherName = (await week.getByRole('button', { pressed: false }).first().getAttribute('aria-label'))!
    const other = week.getByRole('button', { name: otherName })
    await other.click()
    await expect(page).toHaveURL(/den=\d{4}-\d{2}-\d{2}/)
    await expect(other).toHaveAttribute('aria-pressed', 'true')

    // The sheet slides up on both layouts and is dismissed by dragging its handle down.
    await page.getByRole('button', { name: 'Přidat jídlo: Snídaně' }).click()
    const sheet = page.getByRole('dialog', { name: 'Rychlý zápis' })
    await expect(sheet).toBeVisible()
    await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    if (!isMobile) {
      // Desktop keeps a narrow centered column and the sheet slides up over it.
      const main = (await page.locator('#main').boundingBox())!
      const panel = (await sheet.boundingBox())!
      expect(main.width).toBeLessThanOrEqual(720)
      expect(Math.abs(main.x + main.width / 2 - (panel.x + panel.width / 2))).toBeLessThan(2)
      expect(panel.y + panel.height).toBeCloseTo(page.viewportSize()!.height, 0)
    }
    await expect(sheet.getByRole('button', { name: 'Voda' })).toHaveCount(0)

    const viewport = page.viewportSize()!
    await page.setViewportSize({ width: viewport.width, height: 480 })
    const handle = sheet.locator('[data-sheet-handle]')
    const start = (await handle.boundingBox())!
    const scrollTop = await sheet.evaluate((el) => {
      el.scrollTop = el.scrollHeight
      return el.scrollTop
    })
    expect(scrollTop).toBeGreaterThan(0)
    const box = (await handle.boundingBox())!
    expect(box.y).toBeCloseTo(start.y, 0)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + 200, { steps: 8 })
    await page.mouse.up()
    await expect(sheet).toBeHidden()

    await page.goto('/nastaveni')
    if (isMobile) await page.getByRole('navigation', { name: 'Hlavní navigace' }).getByRole('button', { name: 'Deník' }).click()
    else await page.getByRole('link', { name: 'Deník' }).click()
    await expect(page).toHaveURL(/\/denik$/)
  })

  test('scrolls the quick log sheet and dismisses it by pulling down on the content', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Uses touch gestures')
    const viewport = page.viewportSize()!
    await page.setViewportSize({ width: viewport.width, height: 480 })
    const user = await readyUser('quick-log-touch-e2e')
    await login(page, user)
    await page.getByRole('button', { name: 'Přidat jídlo: Snídaně' }).click()

    const sheet = page.getByRole('dialog', { name: 'Rychlý zápis' })
    await expect(sheet).toBeVisible()
    await sheet.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
    const box = (await sheet.boundingBox())!
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + 190)
    const cdp = await page.context().newCDPSession(page)
    const scrollTop = () => sheet.evaluate((el) => el.scrollTop)

    async function swipe(step: number) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let i = 1; i <= 12; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + i * step }] })
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }

    await swipe(-12)
    await expect.poll(scrollTop).toBeGreaterThan(0)
    await swipe(16)
    await expect.poll(scrollTop).toBe(0)
    await expect(sheet).toBeVisible()
    await swipe(12)
    await expect(sheet).toBeHidden()
    await expect(page).toHaveURL(/\/denik$/)
  })
})

test('accepts and declines friend requests from notifications outside Community', async ({ page, isMobile }) => {
  const [recipient, first, second] = await Promise.all([
    readyUser('notice-recipient-e2e'),
    readyUser('notice-first-e2e'),
    readyUser('notice-second-e2e'),
  ])
  await login(page, recipient)

  for (const [sender, button, status] of [[first, 'Přijmout žádost', 'accepted'], [second, 'Odmítnout žádost', 'declined']] as const) {
    const profile = await sender.client.from('profiles').select('username').eq('id', sender.id).single()
    if (profile.error) throw profile.error
    const sent = await sender.client.rpc('send_friend_request', { p_user_id: recipient.id })
    if (sent.error) throw sent.error
    const notification = page.getByRole('listitem').filter({ hasText: `@${profile.data.username}` })
    await expect(notification.getByText('Nová žádost o přátelství', { exact: true })).toBeVisible()
    const response = notification.getByRole('button', { name: button })
    if (isMobile && status === 'declined') {
      // An incomplete upward swipe from a button must not submit its action.
      await expect(notification).toHaveCSS('opacity', '1')
      const box = (await response.boundingBox())!
      const x = Math.round(box.x + box.width / 2)
      const y = Math.round(box.y + box.height / 2)
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 6 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 12 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      const pending = await recipient.client.from('friend_requests').select('status').eq('id', sent.data.id).single()
      expect(pending.data?.status).toBe('pending')
      await expect(response).toBeEnabled()
    }
    await response.click()
    await expect(notification).toBeHidden()
    await expect.poll(async () => {
      const result = await recipient.client.from('friend_requests').select('status').eq('id', sent.data.id).single()
      return result.data?.status
    }).toBe(status)
  }
  await expect(page).toHaveURL(/\/denik$/)
})

test.describe('workout flow (#19, #20, #42)', () => {
  test('builds a routine, trains it set by set and shows the recovery countdown', async ({ page }) => {
    const user = await readyUser('workout-e2e')
    await login(page, user, '/trenink/novy')
    await page.getByLabel('Název tréninku').fill('Push den hrudnikX')
    // Workout names are limited to 16 characters.
    await expect(page.getByLabel('Název tréninku')).toHaveValue('Push den hrudnik')
    await page.getByRole('button', { name: '+ Přidat cviky' }).click()
    await page.getByRole('button', { name: /^Vybrat cvik / }).first().click()
    await page.getByRole('button', { name: /^Přidat vybrané \(1\)/ }).click()
    // Picked exercises save themselves; the workout exists before "Hotovo" is pressed.
    await expect(page).toHaveURL(/\/trenink\/\d+\/upravit$/)
    await page.getByRole('button', { name: 'Hotovo' }).click()
    await expect(page).toHaveURL(/\/trenink\/\d+$/)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Push den hrudnik' })).toBeVisible()

    await page.getByRole('button', { name: 'Spustit trénink' }).click()
    await expect(page).toHaveURL(/\/trenink\/probiha/)
    await page.getByLabel('Skutečná opakování').fill('8')
    await page.getByRole('button', { name: 'Zapsat sérii 1' }).click()
    await expect(page.getByRole('button', { name: 'Zapsat sérii 2' })).toBeVisible()

    await page.getByLabel('Skutečná opakování').fill('12')
    await page.getByRole('button', { name: 'Opravit sérii 1' }).click()
    const edit = page.getByRole('dialog', { name: 'Opravit sérii' })
    await expect(edit.getByLabel('Opakování')).toHaveValue('8')
    await edit.getByLabel('Zátěž').fill('22,75')
    await edit.getByLabel('Opakování').fill('9,5')
    await edit.getByRole('button', { name: 'Uložit' }).click()
    await expect(edit.getByRole('alert')).toContainText('celé číslo')
    await edit.getByLabel('Opakování').fill('9')
    await edit.getByRole('button', { name: 'Uložit' }).click()
    await expect(edit).toBeHidden()
    await expect(page.getByText('22,75 kg × 9', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Skutečná opakování')).toHaveValue('12')

    // A reload in the middle of a session restores it from the server.
    await page.reload()
    await expect(page.getByText('22,75 kg × 9', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Zapsat sérii 2' })).toBeVisible()
    await expect(page.getByText('Tento cvik děláš poprvé.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Statistiky cviku' })).toHaveAttribute('href', /\/statistiky\/cviky\/\d+$/)

    // Player controls: "next" finishes the exercise, "previous" goes back to it.
    await page.getByRole('button', { name: 'Další cvik' }).click()
    await expect(page.getByText('Všechny cviky jsou hotové.')).toBeVisible()
    await page.getByRole('button', { name: 'Předchozí cvik' }).click()
    await expect(page.getByRole('button', { name: 'Zapsat sérii 2' })).toBeVisible()
    await page.getByRole('button', { name: 'Opravit sérii 1' }).click()
    await edit.getByLabel('Opakování').fill('10')
    await edit.getByRole('button', { name: 'Uložit' }).click()
    await expect(page.getByText('22,75 kg × 10', { exact: true })).toBeVisible()
    await expect(page.getByRole('timer')).toHaveCount(0)

    await page.getByRole('button', { name: 'Dokončit trénink' }).click()
    await page.getByRole('button', { name: /Dokončit/ }).last().click()
    await expect(page.getByRole('heading', { name: 'Trénink dokončen' })).toBeVisible()

    await page.goto('/trenink')
    await expect(page.getByText(/Zbývají 3 dny|Zbývá/).first()).toBeVisible()

    // The star toggles at once, without leaving the page.
    const star = page.getByRole('button', { name: 'Oblíbený trénink' })
    const before = await star.getAttribute('aria-pressed')
    await star.click()
    await expect(star).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true')

    await page.goto('/trenink/historie')
    await expect(page.getByRole('link', { name: /^Push den hrudnik/ })).toBeVisible()

    await page.goto('/statistiky?tab=exercises')
    const favoriteExercise = page.getByRole('button', { name: /^Oblíbený cvik / })
    await expect(favoriteExercise).toHaveAttribute('aria-pressed', 'false')
    await favoriteExercise.click()
    await expect(favoriteExercise).toHaveAttribute('aria-pressed', 'true')
    await expect(favoriteExercise).not.toHaveAttribute('aria-disabled', 'true')
    await page.reload()
    await expect(favoriteExercise).toHaveAttribute('aria-pressed', 'true')
    await favoriteExercise.click()
    await expect(favoriteExercise).toHaveAttribute('aria-pressed', 'false')

    // The finished workout shows up as the day's activity in the diary.
    await page.goto('/denik')
    await expect(page.getByRole('region', { name: 'Pohybová aktivita' }).getByRole('button', { name: /^Push den hrudnik/ })).toBeVisible()
  })

  test('adds a cardio exercise with a timer, measures it and computes the energy', async ({ page }) => {
    const user = await readyUser('cardio-e2e')
    await login(page, user, '/trenink/novy')
    await page.getByLabel('Název tréninku').fill('Kardio')
    await page.getByRole('button', { name: '+ Přidat cviky' }).click()
    await page.getByLabel('Hledat cvik').fill('Běžecký pás')
    await page.getByRole('button', { name: 'Vybrat cvik Běžecký pás' }).click()
    await page.getByRole('button', { name: /^Přidat vybrané \(1\)/ }).click()

    const card = page.getByRole('article', { name: 'Kardio – Běžecký pás' })
    await card.getByRole('radio', { name: 'Časovač' }).click()
    await card.getByLabel('Doba', { exact: true }).fill('1')
    await card.getByLabel('Rychlost').fill('6')
    await card.getByLabel('Sklon').fill('5')
    await page.getByRole('button', { name: 'Hotovo' }).click()
    await expect(page).toHaveURL(/\/trenink\/\d+$/)
    await expect(page.getByText('Časovač 1 min · 6 km/h · sklon 5 %')).toBeVisible()

    await page.getByRole('button', { name: 'Spustit trénink' }).click()
    const timer = page.getByRole('timer')
    await expect(timer).toHaveText('1:00')
    await page.getByRole('button', { name: 'Start' }).click()
    await expect(timer).toHaveText('0:58', { timeout: 5_000 })

    // The countdown keeps running across a reload.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Pauza' })).toBeVisible()
    await expect(timer).not.toHaveText('1:00')
    await page.getByRole('button', { name: 'Pauza' }).click()
    await expect(page.getByLabel('Rychlost')).toHaveValue('6')
    await page.getByRole('button', { name: 'Uložit kardio' }).click()
    await expect(page.getByText('Všechny cviky jsou hotové.')).toBeVisible()

    await page.getByRole('button', { name: 'Dokončit trénink' }).click()
    await page.getByRole('button', { name: /Dokončit/ }).last().click()
    await expect(page.getByText(/kardio \d+ min · ~\d+ kcal/)).toBeVisible()
    await page.getByRole('link', { name: 'Zobrazit detail' }).click()
    await expect(page.getByText('podle rychlosti a sklonu')).toBeVisible()
    await expect(page.getByText('Vzdálenost')).toBeVisible()
  })
})
