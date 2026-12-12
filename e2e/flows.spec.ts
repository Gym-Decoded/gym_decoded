import { expect, login, readyUser, sql, test } from './helpers'

test.describe('diary flows persist after reload (#11, #12, #15, #16)', () => {
  test('logs just calories and adds optional macros when editing the entry', async ({ page }) => {
    const user = await readyUser('quick-nutrition-e2e')
    const day = '2026-01-21'
    await login(page, user, `/denik?den=${day}`)
    const lunch = page.getByRole('region', { name: 'Oběd' })
    await lunch.getByRole('button', { name: 'Přidat jídlo: Oběd' }).click()
    await page.getByRole('button', { name: 'Přidat kalorie' }).click()
    await page.getByRole('textbox', { name: 'Energie' }).fill('500')
    await page.route('**/rest/v1/food_log_entries?select=id', (route) => route.fulfill({
      status: 400,
      json: { code: '22P02', message: 'invalid input value for enum log_source: "quick_add"' },
    }), { times: 1 })
    await page.getByRole('button', { name: 'Zapsat kalorie' }).click()
    await expect(page.getByText('Rychlý zápis zatím není na tomto serveru dostupný.')).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Energie' })).toHaveValue('500')
    await page.getByRole('button', { name: 'Zkusit znovu' }).click()
    await expect(page).toHaveURL(`/denik?den=${day}`)

    const entry = lunch.getByRole('button', { name: /^Rychlý zápis/ })
    await expect(entry).toContainText('500 kcal')
    await page.reload()
    await entry.click()
    await lunch.getByRole('button', { name: 'Upravit Rychlý zápis' }).click()
    await expect(page.getByRole('textbox', { name: /Bílkoviny/ })).toHaveValue('')
    await page.getByRole('textbox', { name: /Bílkoviny/ }).fill('15,5')
    await page.getByRole('textbox', { name: 'Energie' }).fill('265')
    await page.getByRole('button', { name: 'Uložit změny' }).click()
    await expect(entry).toContainText('265 kcal')
    const rows = await sql<{ protein_g: string; food_id: string | null }>(
      'select protein_g, food_id from public.food_log_entries where user_id = $1', [user.id],
    )
    expect(rows).toHaveLength(1)
    expect(Number(rows[0]!.protein_g)).toBe(15.5)
    expect(rows[0]!.food_id).toBeNull()
  })

  test('keeps a selection across searches, edits its portions and logs separate entries', async ({ page }) => {
    const user = await readyUser('batch-food-e2e')
    const day = '2026-01-21'
    const { error } = await user.client.from('foods').insert([
      { name: 'Testovací granola', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 400 } },
      { name: 'Testovací kefír', kind: 'drink', base_unit: 'ml', nutrients: { 'energy-kcal': 55 } },
    ])
    expect(error).toBeNull()
    await login(page, user, `/zapis/jidlo?den=${day}&cast=breakfast`)
    await page.getByRole('button', { name: 'Vybrat více' }).click()
    await page.getByRole('searchbox').fill('Testovací granola')
    await page.getByRole('button', { name: /Testovací granola/ }).click()
    await page.getByRole('searchbox').fill('Testovací kefír')
    await page.getByRole('button', { name: /Testovací kefír/ }).click()
    await page.getByRole('button', { name: 'Zkontrolovat výběr (2)' }).click()
    const review = page.getByRole('dialog', { name: 'Vybrané potraviny' })
    await review.getByRole('group', { name: 'Testovací granola' }).getByRole('textbox', { name: 'Množství jedné porce' }).fill('45,5')
    await review.getByRole('group', { name: 'Testovací kefír' }).getByRole('textbox', { name: 'Počet porcí' }).fill('2')
    await review.getByRole('button', { name: 'Zapsat vybrané' }).click()

    await expect(page).toHaveURL(`/denik?den=${day}`)
    await page.reload()
    const breakfast = page.getByRole('region', { name: 'Snídaně' })
    await expect(breakfast.getByRole('button', { name: /Testovací granola/ })).toContainText('45,5 g')
    await expect(breakfast.getByRole('button', { name: /Testovací kefír/ })).toContainText('200 ml')
  })

  test('repeats a meal from the previous day without showing saved templates', async ({ page }) => {
    const user = await readyUser('saved-meal-e2e')
    const sourceDay = '2026-01-21'
    const targetDay = '2026-01-22'
    const foodPhoto = 'https://images.openfoodfacts.org/images/products/test-previous-meal.png'
    await page.route(foodPhoto, (request) => request.fulfill({
      contentType: 'image/png',
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKZ0AAAAASUVORK5CYII=', 'base64'),
    }))
    const { data: foods, error: foodError } = await user.client.from('foods').insert([
      { name: 'Testovací kaše', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 150 }, image_url: foodPhoto },
      { name: 'Testovací jablko', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 45 } },
    ]).select('id')
    expect(foodError).toBeNull()
    const entryIds: number[] = []
    for (const food of foods!) {
      const { data: entries, error } = await user.client.rpc('log_food', { p_food_id: food.id, p_meal: 'breakfast', p_quantity: 80, p_days: [sourceDay] })
      expect(error).toBeNull()
      entryIds.push(entries![0]!.id)
    }
    const { error: saveError } = await user.client.rpc('save_diary_meal', {
      p_name: 'Moje kaše', p_day: sourceDay, p_meal: 'breakfast', p_entry_ids: entryIds.slice(0, 1),
      p_client_request_id: crypto.randomUUID(),
    })
    expect(saveError).toBeNull()

    await login(page, user, `/denik?den=${sourceDay}`)
    await page.getByRole('region', { name: 'Snídaně' }).getByRole('button', { name: 'Přidat jídlo: Snídaně' }).click()
    await expect(page.getByRole('button', { name: 'Vytvořit vlastní potravinu' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Moje jídla' }).click()
    await expect(page.getByRole('link', { name: 'Nové jídlo' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Vlastní jídla a nápoje' }).getByRole('link', { name: 'Testovací jablko', exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Uložená jídla' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Zapsat Moje kaše' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Uložit jídlo z deníku' })).toHaveCount(0)

    await page.goto(`/zapis/jidlo?den=${targetDay}&cast=breakfast`)
    await page.getByRole('link', { name: 'Moje jídla' }).click()
    const library = page.getByRole('navigation', { name: 'Moje jídla a recepty' })
    const previous = page.getByRole('region', { name: 'Zopakovat jídlo z předchozího dne' })
    await previous.getByRole('button', { name: 'Oběd' }).click()
    await expect(previous.getByText('Žádný záznam · Oběd')).toBeVisible()
    await library.getByRole('link', { name: 'Moje recepty' }).click()
    await expect(page).toHaveURL(`/zapis/recepty?den=${targetDay}&cast=lunch`)
    await expect(library.getByRole('link', { name: 'Moje recepty' })).toHaveAttribute('aria-current', 'page')
    await library.getByRole('link', { name: 'Moje jídla' }).click()
    await expect(previous.getByRole('button', { name: 'Oběd' })).toHaveAttribute('aria-pressed', 'true')
    await previous.getByRole('button', { name: 'Snídaně' }).click()
    const foodImage = previous.getByRole('listitem').filter({ hasText: 'Testovací kaše' }).locator('img')
    await expect(foodImage).toHaveAttribute('src', foodPhoto)
    await expect.poll(() => foodImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    await expect(previous.getByRole('listitem').filter({ hasText: 'Testovací jablko' }).locator('img')).toHaveClass(/food-image--placeholder/)
    await previous.getByRole('button', { name: 'Zkopírovat do deníku' }).click()
    await expect(page).toHaveURL(`/denik?den=${targetDay}`)
    await page.reload()
    await expect(page.getByRole('region', { name: 'Snídaně' }).getByText('2 položky')).toBeVisible()
  })

  test('creates, edits and logs custom food from My Meals', async ({ page }) => {
    const user = await readyUser('my-food-e2e')
    const day = '2026-01-22'
    const foodName = 'Moje domácí granola s oříšky'
    const editedName = 'Moje domácí granola s mandlemi'
    const mealsUrl = `/zapis/moje-jidla?den=${day}&cast=lunch`
    await login(page, user, `/zapis/jidlo?den=${day}&cast=lunch`)
    await page.getByRole('searchbox', { name: 'Hledat jídlo nebo pití' }).fill(foodName)
    await page.getByRole('link', { name: 'Otevřít Moje jídla' }).click()
    await page.getByRole('link', { name: 'Nové jídlo' }).click()
    const name = page.getByRole('textbox', { name: 'Název', exact: true })
    await expect(name).toHaveValue(foodName)
    await page.getByText('Další živiny (nepovinné)').click()
    await expect(page.getByRole('searchbox', { name: 'Hledat živinu' })).toBeVisible()
    await page.getByText('Další živiny (nepovinné)').click()
    await page.getByRole('textbox', { name: 'Energie' }).fill('420')
    await page.getByRole('button', { name: 'Uložit jídlo' }).click()
    await expect(page).toHaveURL(mealsUrl)

    const ownFoods = page.getByRole('region', { name: 'Vlastní jídla a nápoje' })
    await page.reload()
    await ownFoods.getByRole('link', { name: `Upravit ${foodName}` }).click()
    await name.fill(editedName)
    await page.getByRole('button', { name: 'Uložit změny' }).click()
    await expect(page).toHaveURL(mealsUrl)
    const item = ownFoods.getByRole('link', { name: editedName, exact: true })
    await item.click()
    await page.getByRole('link', { name: 'Moje jídla' }).click()
    await expect(page).toHaveURL(mealsUrl)
    await item.click()
    await page.getByRole('button', { name: 'Přidat do deníku' }).click()
    await expect(page).toHaveURL(`/denik?den=${day}`)
    await expect(page.getByRole('region', { name: 'Oběd' }).getByRole('button', { name: new RegExp(editedName) })).toContainText('420 kcal')
  })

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

    // Leaving the diary keeps the undo window running.
    await water.click()
    await breakfast.getByRole('button', { name: 'Smazat Voda' }).click()
    await expect(water).toBeHidden()
    await page.getByRole('navigation', { name: 'Hlavní navigace' }).filter({ visible: true }).getByRole('link', { name: 'Trénink' }).click()
    await expect(page).toHaveURL(/\/trenink/)
    await undo.click()
    await expect(undo).toBeHidden()
    await page.goBack()
    await expect(water).toBeVisible()
  })

  test('opens the logged food detail and persists deletion across an immediate reload', async ({ page }) => {
    const user = await readyUser('diary-detail-e2e')
    const day = '2026-01-21'
    const target = await user.client.from('nutrition_targets').update({ energy_kcal: 2400 }).eq('user_id', user.id)
    expect(target.error).toBeNull()
    const { data: food, error: foodError } = await user.client.from('foods').insert({
      name: 'Banán', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 87.6, proteins: 1.06, sugars: 10, 'vitamin-c': 7.16 },
    }).select('id').single()
    expect(foodError).toBeNull()
    const { data: portion, error: portionError } = await user.client.from('food_portions').insert({
      food_id: food!.id, kind: 'serving', label: '1 kus', quantity: 120, is_default: true,
    }).select('id').single()
    expect(portionError).toBeNull()
    const logged = await user.client.rpc('log_food', {
      p_food_id: food!.id, p_meal: 'snack', p_quantity: 16.6, p_servings: 2,
      p_portion_id: portion!.id, p_days: [day], p_client_request_id: crypto.randomUUID(),
    })
    expect(logged.error).toBeNull()
    await login(page, user, `/denik?den=${day}`)

    const incompleteNotice = page.getByText('1 položka nemá úplné nutriční údaje')
    await expect(incompleteNotice).toBeVisible()
    await page.getByRole('button', { name: 'Zobrazit podrobnosti' }).click()
    await expect(page.getByText('3.3 / 60 g', { exact: true })).toBeVisible()

    const snacks = page.getByRole('region', { name: 'Svačiny' })
    const banana = snacks.getByRole('button', { name: /^Banán/ })
    await banana.click()
    await expect(snacks.getByRole('button', { name: 'Upravit Banán' })).toBeVisible()
    await snacks.getByRole('link', { name: 'Detail Banán' }).click()
    await expect(page).toHaveURL(`/zapis/potravina/${food!.id}?den=${day}&cast=snack&mnozstvi=16.6&porce=2&porceId=${portion!.id}`)
    await expect(page.getByText('Celkem 33,2 g', { exact: true })).toBeVisible()
    await expect(page.getByRole('row', { name: /Vitamin C/ })).toContainText('2,3771 mg')

    await page.goBack()
    await banana.click()
    await snacks.getByRole('button', { name: 'Smazat Banán' }).click()
    await expect(banana).toBeHidden()
    await page.reload()

    await expect(snacks.getByText('Co si dáš ke svačině?')).toBeVisible()
    await expect(incompleteNotice).toHaveCount(0)
    await page.getByRole('button', { name: 'Zobrazit podrobnosti' }).click()
    await expect(page.getByText('0 / 60 g', { exact: true })).toBeVisible()
    expect(await sql('select id from public.food_log_entries where user_id = $1', [user.id])).toEqual([])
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
      const sidebar = (await page.locator('.desktop-sidebar').boundingBox())!
      const main = (await page.locator('#main').boundingBox())!
      const panel = (await sheet.boundingBox())!
      expect(main.width).toBeLessThanOrEqual(720)
      expect(panel.x).toBeCloseTo(sidebar.x, 0)
      expect(panel.x + panel.width).toBeCloseTo(main.x + main.width, 0)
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
    if (isMobile) await page.getByRole('navigation', { name: 'Hlavní navigace' }).getByRole('link', { name: 'Deník' }).click()
    else await page.getByRole('link', { name: 'Gym Decoded – Deník' }).click()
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
  test('adds checked exercises immediately and saves their order when building or editing a routine', async ({ page, isMobile }) => {
    const user = await readyUser('workout-reorder-e2e')
    const [squat, pushUp, cardio] = ['Testovací dřep', 'Testovací klik', 'Testovací ergometr'] as const
    const fixtures = await user.client.from('exercises').insert([
      { name: squat, muscle_group: 'chest', kind: 'strength', cardio_type: null },
      { name: pushUp, muscle_group: 'chest', kind: 'strength', cardio_type: null },
      { name: cardio, muscle_group: 'cardio', kind: 'cardio', cardio_type: 'other' },
    ]).select('id, name')
    if (fixtures.error) throw fixtures.error
    const ids = new Map(fixtures.data.map(({ id, name }) => [name, id]))
    await login(page, user, '/trenink/novy')
    await page.getByLabel('Název tréninku').fill('Přesun cviků')
    await page.getByRole('button', { name: '+ Přidat cviky' }).click()
    const picker = page.getByRole('dialog', { name: 'Vybrat cviky' })
    const filter = picker.getByRole('button', { name: /^Partie/ })
    const filterOptions = picker.getByRole('listbox', { name: 'Partie' })
    const muscleIcon = (name: string) => picker.getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: `Vybrat cvik ${name}`, exact: true }) })
      .locator('svg use')
    const benchPress = picker.getByRole('button', { name: 'Vybrat cvik Bench press', exact: true })
    await expect(benchPress).toBeVisible()
    await filter.click()
    await filterOptions.getByRole('option', { name: 'Záda', exact: true }).click()
    await expect(benchPress).toHaveCount(0)
    for (const name of ['Přítahy', 'Face pull']) {
      const icon = muscleIcon(name)
      await expect(icon).toHaveAttribute('href', /#back$/)
      await expect.poll(() => icon.evaluate((use: SVGUseElement) => use.getBBox().width)).toBeGreaterThan(0)
    }
    await filter.click()
    await filterOptions.getByRole('option', { name: 'Všechny partie', exact: true }).click()
    await expect(benchPress).toBeVisible()
    await expect(muscleIcon('Face pull')).toHaveAttribute('href', /#shoulders$/)
    await picker.getByLabel('Hledat cvik').fill('Testovací')
    const select = (name: string) => picker.getByRole('button', { name: `Vybrat cvik ${name}` })
    for (const name of [squat, pushUp, cardio]) {
      await select(name).click()
      await expect(select(name)).toHaveAttribute('aria-pressed', 'true')
    }
    await expect(picker.getByRole('button', { name: /Přidat vybrané/ })).toHaveCount(0)
    await expect(page).toHaveURL(/\/trenink\/\d+\/upravit$/)
    const workoutId = Number(new URL(page.url()).pathname.split('/')[2])
    const savedOrder = async () => {
      const result = await user.client.from('workout_exercises').select('exercise_id').eq('workout_id', workoutId).order('position')
      if (result.error) throw result.error
      return result.data.map(({ exercise_id }) => exercise_id)
    }
    await expect.poll(savedOrder).toEqual([ids.get(squat), ids.get(pushUp), ids.get(cardio)])
    await select(cardio).click()
    await expect(select(cardio)).toHaveAttribute('aria-pressed', 'false')
    await select(cardio).click()
    await expect(select(cardio)).toHaveAttribute('aria-pressed', 'true')
    await picker.getByRole('button', { name: 'Zavřít výběr' }).click()

    const list = page.getByRole('region', { name: 'Cviky v tréninku' })
    const rows = list.getByRole('listitem')
    const grip = list.getByRole('button', { name: `Přesunout cvik ${cardio}` })
    await expect(rows).toHaveCount(3)
    await list.getByLabel(`Série – ${squat}`).selectOption('4')
    await list.getByRole('article', { name: `Kardio – ${cardio}` }).getByLabel('Doba', { exact: true }).fill('5')
    const icon = grip.locator('[data-icon="drag"]')
    await expect(icon).toHaveCSS('width', '14px')
    await expect(icon).toHaveCSS('height', '22px')
    await expect(icon).toHaveCSS('mask-image', /url/)
    await grip.scrollIntoViewIfNeeded()
    const source = (await grip.boundingBox())!
    const target = (await rows.first().boundingBox())!
    const x = Math.round(source.x + source.width / 2)
    const y = Math.round(source.y + source.height / 2)
    const targetY = Math.round(target.y + target.height / 2)

    if (isMobile) {
      const touch = await page.context().newCDPSession(page)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: targetY }] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, targetY, { steps: 6 })
      await page.mouse.up()
    }

    await expect(rows.first()).toContainText(cardio)
    await expect.poll(savedOrder).toEqual([ids.get(cardio), ids.get(squat), ids.get(pushUp)])
    await page.reload()
    await expect(rows.first()).toContainText(cardio)
    await expect(list.getByLabel(`Série – ${squat}`)).toHaveValue('4')
    await expect(list.getByRole('article', { name: `Kardio – ${cardio}` }).getByLabel('Doba', { exact: true })).toHaveValue('5')

    await grip.press('Space')
    await grip.press('ArrowDown')
    await grip.press('Enter')
    await expect(rows.first()).toContainText(squat)
    await expect(grip).toBeFocused()
    await expect.poll(savedOrder).toEqual([ids.get(squat), ids.get(cardio), ids.get(pushUp)])
  })

  test('interleaves split sets locally while the workout is running', async ({ page }) => {
    const user = await readyUser('workout-split-e2e')
    const first = 'Střídavý dřep'
    const second = 'Střídavý klik'
    const cardio = 'Rozcvičení na kole'
    const exercises = await user.client.from('exercises').insert([
      { name: first, muscle_group: 'chest', kind: 'strength', cardio_type: null },
      { name: second, muscle_group: 'chest', kind: 'strength', cardio_type: null },
      { name: cardio, muscle_group: 'cardio', kind: 'cardio', cardio_type: 'other' },
    ]).select('id, name')
    if (exercises.error) throw exercises.error
    const workout = await user.client.rpc('save_workout', {
      p_workout_id: null as unknown as number,
      p_name: 'Střídání cviků',
      p_exercises: [cardio, first, second].map((name) => ({
        exercise_id: exercises.data.find((exercise) => exercise.name === name)!.id,
        sets: 3,
        rest_seconds: 45,
      })),
    })
    if (workout.error) throw workout.error

    const orderRequests: string[] = []
    await page.route(/\/rest\/v1\/rpc\/(edit_live_workout_order|get_previous_workout_sets)$/, async (route) => {
      orderRequests.push(route.request().url())
      await route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Function not found' } })
    })
    await login(page, user, `/trenink/${workout.data}`)
    await page.getByRole('button', { name: 'Spustit trénink' }).click()
    const progress = page.getByRole('list', { name: 'Postup cviků' })
    const workoutProgress = page.getByRole('progressbar', { name: 'Průběh tréninku' })
    const editOrder = page.getByRole('button', { name: 'Upravit pořadí' })
    await expect(workoutProgress).toHaveAttribute('max', '7')
    await expect(workoutProgress).toHaveAttribute('value', '0')
    await expect(progress.locator('[aria-current="step"]')).toContainText(cardio)
    await expect(editOrder).toHaveCount(0)
    const sessionExercises = async () => {
      const { data, error } = await user.client.from('workout_session_exercises')
        .select('id, name, position, planned_sets, completed_at').order('position')
      if (error) throw error
      return data
    }
    const original = await sessionExercises()
    expect(original.map(({ name }) => name)).toEqual([cardio, first, second])
    await page.getByRole('button', { name: 'Další cvik' }).click()
    const finish = page.getByRole('button', { name: 'Dokončit trénink' })
    await expect(editOrder).toBeVisible()
    const finishBounds = (await finish.boundingBox())!
    const orderBounds = (await editOrder.boundingBox())!
    expect(finishBounds.y).toBe(orderBounds.y)
    expect(finishBounds.x + finishBounds.width).toBeLessThan(orderBounds.x)
    await expect(workoutProgress).toHaveAttribute('value', '0')
    await editOrder.click()
    const order = page.getByRole('dialog', { name: 'Pořadí zbývajících cviků' })
    const rows = order.getByRole('listitem')
    await expect(rows).toHaveCount(2)
    await expect(order.getByText(cardio)).toHaveCount(0)
    await order.getByRole('button', { name: `Posunout nahoru: ${second}`, exact: true }).click()
    await expect(rows.first()).toContainText(second)
    await order.getByRole('button', { name: `Rozdělit na série: ${second}` }).click()
    await order.getByRole('button', { name: `Rozdělit na série: ${first}` }).click()
    await expect(rows).toHaveCount(6)

    const up = (number: number) => order.getByRole('button', { name: `Posunout nahoru: ${first}, série ${number}` })
    await up(1).click()
    await expect(rows.nth(2)).toContainText(`${first}, série 1`)
    await up(1).click()
    await up(2).click()
    await expect(rows).toContainText([
      `${second}, série 1`, `${first}, série 1`, `${second}, série 2`,
      `${first}, série 2`, `${second}, série 3`, `${first}, série 3`,
    ])
    await order.getByRole('button', { name: 'Hotovo' }).click()
    const originalStrengthRows = original.slice(1)
    expect((await sessionExercises()).slice(1)).toEqual(originalStrengthRows)
    await page.reload()
    let loggedSets = 0
    const load = page.getByRole('spinbutton', { name: 'Zátěž' })
    for (const number of [1, 2, 3]) {
      for (const name of [second, first]) {
        await expect(progress.locator('[aria-current="step"]')).toContainText(`${name} · série ${number}`)
        const weight = name === first ? '42.5' : '0'
        if (number === 1) {
          await expect(load).toHaveValue('20')
          await load.fill(weight)
        } else {
          await expect(load).toHaveValue(weight)
        }
        await page.getByLabel('Skutečná opakování').fill('8')
        await page.getByRole('button', { name: `Zapsat sérii ${number}` }).click()
        loggedSets += 1
        await expect(workoutProgress).toHaveAttribute('value', String(loggedSets))
      }
    }
    await expect(page.getByText('Všechny cviky jsou hotové.')).toBeVisible()
    await expect(page.getByRole('timer')).toBeVisible()
    const stored = await sessionExercises()
    expect(stored.map(({ id }) => id)).toEqual(original.map(({ id }) => id))
    expect(stored.every(({ completed_at }) => completed_at !== null)).toBe(true)
    const { data: sets, error: setsError } = await user.client.from('workout_sets')
      .select('session_exercise_id, set_number, load_kg').order('set_number')
    if (setsError) throw setsError
    for (const { id, name } of originalStrengthRows) {
      expect(sets.filter((set) => set.session_exercise_id === id).map((set) => [set.set_number, set.load_kg]))
        .toEqual([1, 2, 3].map((number) => [number, name === first ? 42.5 : 0]))
    }
    expect(orderRequests).toEqual([])
    await page.getByRole('button', { name: 'Dokončit trénink' }).click()
    await page.getByRole('dialog', { name: 'Dokončit trénink?' }).getByRole('button', { name: 'Dokončit', exact: true }).click()
    await page.getByRole('link', { name: 'Zobrazit detail' }).click()
    await expect(page.getByRole('heading', { name: first, exact: true })).toHaveCount(1)
    await expect(page.getByRole('heading', { name: second, exact: true })).toHaveCount(1)
  })

  test('finishes a workout, publishes it to the feed and shows the recovery countdown', async ({ page, isMobile }) => {
    const user = await readyUser('workout-e2e')
    const hiddenFocusWarnings: string[] = []
    page.on('console', (message) => {
      if (message.text().includes('Blocked aria-hidden')) hiddenFocusWarnings.push(message.text())
    })
    await login(page, user, '/trenink/novy')
    await page.getByLabel('Název tréninku').fill('Push den hrudnikX')
    // Workout names are limited to 16 characters.
    await expect(page.getByLabel('Název tréninku')).toHaveValue('Push den hrudnik')
    await page.getByRole('button', { name: '+ Přidat cviky' }).click()
    await page.getByRole('button', { name: /^Vybrat cvik / }).first().click()
    await page.getByRole('button', { name: 'Zavřít výběr' }).click()
    // Picked exercises save themselves; the workout exists before "Hotovo" is pressed.
    await expect(page).toHaveURL(/\/trenink\/\d+\/upravit$/)
    await page.getByRole('button', { name: 'Hotovo' }).click()
    await expect(page).toHaveURL(/\/trenink\/\d+$/)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Push den hrudnik' })).toBeVisible()

    await page.getByRole('button', { name: 'Spustit trénink' }).click()
    await expect(page).toHaveURL(/\/trenink\/probiha/)
    await expect(page.getByRole('button', { name: 'Upravit pořadí' })).toHaveCount(0)
    const workoutProgress = page.getByRole('progressbar', { name: 'Průběh tréninku' })
    await expect(workoutProgress).toHaveAttribute('max', '3')
    await page.getByLabel('Skutečná opakování').fill('8')
    await page.getByRole('button', { name: 'Zapsat sérii 1' }).click()
    await expect(workoutProgress).toHaveAttribute('value', '1')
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

    for (const [set, progress] of [[2, 2], [3, 3], [4, 3]]) {
      await page.getByLabel('Skutečná opakování').fill('8')
      await page.getByRole('button', { name: `Zapsat sérii ${set}` }).click()
      await expect(page.getByRole('button', { name: `Opravit sérii ${set}` })).toBeVisible()
      await expect(workoutProgress).toHaveAttribute('value', String(progress))
    }

    await page.getByRole('button', { name: 'Dokončit trénink' }).click()
    await page.getByRole('button', { name: /Dokončit/ }).last().click()
    await expect(page.getByRole('status').filter({ hasText: 'Trénink dokončen' })).toBeVisible()

    await page.getByRole('button', { name: 'Sdílet trénink', exact: true }).click()
    const share = page.getByRole('dialog', { name: 'Sdílet trénink' })
    await expect(share.getByRole('link', { name: 'Stáhnout obrázek' })).toBeVisible()
    await expect(page).toHaveURL('/trenink/probiha')
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const frame = document.createElement('canvas')
        frame.width = 640
        frame.height = 480
        const context = frame.getContext('2d')!
        context.fillStyle = '#43806e'
        context.fillRect(0, 0, frame.width, frame.height)
        return frame.captureStream()
      }
    })
    await share.getByRole('button', { name: 'Vyfotit', exact: true }).click()
    const camera = page.getByRole('dialog', { name: 'Vyfotit trénink' })
    const shutter = camera.getByRole('button', { name: 'Pořídit fotku' })
    await expect(shutter).toBeEnabled()
    const track = await camera.locator('video').evaluateHandle((video: HTMLVideoElement) =>
      (video.srcObject as MediaStream).getVideoTracks()[0]!,
    )
    await shutter.click()
    await expect(share.getByRole('button', { name: 'Odebrat fotku' })).toBeVisible()
    await expect.poll(() => track.evaluate((value) => value.readyState)).toBe('ended')
    await track.dispose()
    await share.getByLabel('Popisek pro přátele').fill('Povedený trénink.')
    await share.getByRole('button', { name: 'Zveřejnit pro přátele' }).click()
    await expect(page).toHaveURL('/komunita')
    await expect(page.getByRole('main')).toBeFocused()
    expect(hiddenFocusWarnings).toEqual([])

    const post = page.getByRole('article').filter({ hasText: 'Povedený trénink.' })
    const title = post.getByRole('heading', { name: 'Push den hrudnik' })
    if (isMobile) {
      await title.tap()
      await title.tap()
    } else {
      await title.dblclick()
    }
    const like = post.getByRole('button', { name: /To se mi líbí/ })
    await expect(like).toHaveAttribute('aria-pressed', 'true')
    await expect(like).toHaveAccessibleName(/1$/)
    await post.getByRole('button', { name: /Komentáře k tréninku/ }).click()
    const comments = page.getByRole('dialog', { name: 'Komentáře' })
    await comments.getByRole('textbox', { name: 'Napsat komentář' }).fill('Pěkný výkon!')
    await comments.getByRole('button', { name: 'Přidat komentář' }).click()
    await expect(comments.getByText('Pěkný výkon!')).toBeVisible()
    await comments.getByRole('button', { name: 'Odpovědět', exact: true }).click()
    const reply = comments.getByRole('textbox', { name: /^Napsat odpověď uživateli/ })
    await expect(reply).toBeFocused()
    await reply.fill('Díky, příště zkusím víc.')
    await comments.getByRole('button', { name: 'Odeslat odpověď' }).click()
    await expect(comments.getByText('Díky, příště zkusím víc.')).toBeVisible()
    await comments.getByRole('button', { name: 'Skrýt odpovědi' }).click()
    await expect(comments.getByText('Díky, příště zkusím víc.')).toBeHidden()
    await comments.getByRole('button', { name: 'Zobrazit 1 odpověď' }).click()
    await expect(comments.getByText('Díky, příště zkusím víc.')).toBeVisible()

    await page.goto('/trenink')
    await expect(page.getByText(/Zbývají 3 dny|Zbývá/).first()).toBeVisible()

    // The star toggles at once, without leaving the page.
    const star = page.getByRole('button', { name: 'Oblíbený trénink' })
    const before = await star.getAttribute('aria-pressed')
    await star.click()
    await expect(star).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true')

    await page.goto('/trenink/historie')
    await page.getByRole('link', { name: /^Push den hrudnik/ }).click()
    const historyShare = page.getByRole('button', { name: 'Sdílet trénink', exact: true })
    await expect(historyShare).toBeVisible()
    expect(await historyShare.evaluate((button) =>
      Math.abs(button.getBoundingClientRect().width - button.parentElement!.clientWidth),
    )).toBeLessThan(1)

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
    await page.getByRole('button', { name: 'Zavřít výběr' }).click()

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
    await expect(page.getByRole('progressbar', { name: 'Průběh tréninku' })).toHaveAttribute('value', '1')

    await page.getByRole('button', { name: 'Dokončit trénink' }).click()
    await page.getByRole('button', { name: /Dokončit/ }).last().click()
    await expect(page.getByText('Čas kardia', { exact: true })).toBeVisible()
    await expect(page.getByText('Odhad energie', { exact: true })).toBeVisible()
    await expect(page.getByText(/^\d+ kcal$/)).toBeVisible()
    await page.getByRole('link', { name: 'Zobrazit detail' }).click()
    await expect(page).toHaveURL(/\/trenink\/historie\/\d+$/)
    await expect(page.getByText('podle rychlosti a sklonu')).toBeVisible()
    await expect(page.getByText('Vzdálenost', { exact: true })).toBeVisible()
  })
})
