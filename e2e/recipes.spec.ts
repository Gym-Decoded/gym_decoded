import { expect, login, readyUser, test } from './helpers'

test('shows ingredient thumbnails and keeps the recipe photo when logging a fractional portion', async ({ page, isMobile }) => {
  const user = await readyUser('recipes-e2e')
  const day = '2026-01-21'
  const ingredientPhoto = 'https://images.openfoodfacts.org/images/products/test-recipe-ingredient.png'
  const thumbnail = (section: ReturnType<typeof page.getByRole>) => section.locator(`img[src="${ingredientPhoto}"]`)
  const { error } = await user.client.from('foods').insert({
    name: 'Testovací vločky', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 400, proteins: 10 },
    image_url: ingredientPhoto,
  })
  expect(error).toBeNull()
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 })
  await login(page, user, `/denik?den=${day}`)
  const breakfast = page.getByRole('region', { name: 'Snídaně' })
  await breakfast.getByRole('button', { name: 'Přidat jídlo: Snídaně' }).click()
  await expect(page.getByRole('button', { name: 'Recepty', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Moje jídla', exact: true }).click()
  const switcher = page.getByRole('navigation', { name: 'Moje jídla a recepty' })
  const recipesLink = switcher.getByRole('link', { name: 'Moje recepty' })
  await expect(switcher.getByRole('link', { name: 'Moje jídla' })).toHaveAttribute('aria-current', 'page')
  const navElement = await switcher.elementHandle()
  const indicatorBefore = await switcher.evaluate((nav) => getComputedStyle(nav, '::before').transform)
  await recipesLink.click()
  await expect(recipesLink).toHaveAttribute('aria-current', 'page')
  expect(await switcher.evaluate((element, before) => element === before, navElement)).toBe(true)
  await expect.poll(() => switcher.evaluate((nav) => getComputedStyle(nav, '::before').transform)).not.toBe(indicatorBefore)
  await page.getByRole('link', { name: 'Nový recept' }).click()
  const source = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 800
    const context = canvas.getContext('2d')!
    const pixels = context.createImageData(canvas.width, canvas.height)
    let seed = 43
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      pixels.data[i] = seed >>> 24
      pixels.data[i + 1] = (seed >>> 16) & 255
      pixels.data[i + 2] = (seed >>> 8) & 255
      pixels.data[i + 3] = 255
    }
    context.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  expect(Buffer.from(source, 'base64').length).toBeGreaterThan(1_000_000)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Přidat fotku (volitelně)' }).click()
  await (await chooser).setFiles({ name: 'velka-fotka.png', mimeType: 'image/png', buffer: Buffer.from(source, 'base64') })
  const preview = page.getByRole('img', { name: 'Fotka receptu' })
  await expect(preview).toBeVisible()
  const compressed = (await preview.getAttribute('src'))!
  expect(compressed).toMatch(/^data:image\/(webp|jpeg);base64,/)
  expect(Buffer.from(compressed.split(',')[1]!, 'base64').length).toBeLessThanOrEqual(40 * 1024)
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  expect(await preview.evaluate((image: HTMLImageElement) => Math.max(image.naturalWidth, image.naturalHeight))).toBeLessThanOrEqual(512)
  const [encodedType, encodedPhoto] = compressed.split(',')
  await page.route(ingredientPhoto, (request) => request.fulfill({
    contentType: encodedType!.slice(5, -7), body: Buffer.from(encodedPhoto!, 'base64'),
  }))
  const ingredients = page.getByRole('region', { name: 'Suroviny' })
  await page.getByRole('textbox', { name: 'Název receptu' }).fill('Moje vločky')
  await page.getByRole('textbox', { name: 'Počet porcí celého receptu' }).fill('2')
  await page.getByRole('button', { name: 'Přidat surovinu' }).click()
  await page.getByRole('searchbox', { name: 'Přidat surovinu' }).fill('Testovací vločky')
  await expect(thumbnail(ingredients)).toBeVisible()
  await expect.poll(() => thumbnail(ingredients).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.getByRole('button', { name: 'Vybrat Testovací vločky' }).click()
  await expect(thumbnail(ingredients)).toBeVisible()
  await page.getByRole('textbox', { name: 'Množství (g) – 1' }).fill('125')
  await expect(page.getByRole('region', { name: 'Na jednu porci' })).toContainText('250 kcal')
  await page.getByRole('button', { name: 'Uložit recept' }).click()
  const savedRecipe = page.getByRole('link', { name: /^Moje vločky/ })
  await expect(savedRecipe.locator('img')).toHaveAttribute('src', compressed)
  await savedRecipe.click()
  await expect(preview).toHaveAttribute('src', compressed)
  await expect(thumbnail(ingredients)).toBeVisible()
  await page.getByRole('link', { name: 'Recepty', exact: true }).click()
  if (isMobile) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Zapsat Moje vločky' }).click()
  const dialog = page.getByRole('dialog', { name: 'Moje vločky' })
  if (isMobile) await expect(dialog).toHaveCSS('animation-name', 'none')
  await dialog.getByRole('textbox', { name: 'Kolik porcí zapsat?' }).fill('1,5')
  await expect(dialog.getByText('375 kcal', { exact: true })).toBeVisible()
  expect(await dialog.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(await dialog.evaluate((element) => element.clientWidth))
  await dialog.getByRole('button', { name: 'Zapsat do deníku' }).click()
  await expect(page).toHaveURL(`/denik?den=${day}`)
  await page.reload()
  const entry = breakfast.getByRole('button', { name: /^Moje vločky/ })
  await expect(entry).toContainText('1,5 porce')
  await expect(entry).toContainText('375 kcal')
  await expect(entry.locator('img')).toHaveAttribute('src', compressed)
  await expect.poll(() => entry.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await entry.click()
  await breakfast.getByRole('button', { name: 'Upravit Moje vločky' }).click()
  await expect(page.getByRole('img', { name: 'Fotografie: Moje vločky' })).toHaveAttribute('src', compressed)
  await page.getByRole('textbox', { name: 'Počet porcí' }).fill('2')
  await page.getByRole('button', { name: 'Uložit změny' }).click()
  await expect(entry).toContainText('500 kcal')

  await page.goto('/zapis/moje-jidla?den=2026-01-22&cast=breakfast')
  const previous = page.getByRole('region', { name: 'Zopakovat jídlo z předchozího dne' })
  const previousPhoto = previous.getByRole('listitem').filter({ hasText: 'Moje vločky' }).locator('img')
  await expect(previousPhoto).toHaveAttribute('src', compressed)
  await expect.poll(() => previousPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
})

test('automatically matches ingredients and flags rows that need a correction', async ({ page, isMobile }) => {
  const user = await readyUser('recipe-import-e2e')
  const { error } = await user.client.from('foods').insert([
    { name: 'Testovací jogurt', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 60 } },
    { name: 'Mléko', kind: 'drink', base_unit: 'ml', nutrients: { 'energy-kcal': 20 } },
  ])
  expect(error).toBeNull()
  if (isMobile) await page.setViewportSize({ width: 320, height: 800 })
  await login(page, user, '/zapis/recepty')
  await expect(page.getByRole('region', { name: 'Moje recepty' })).toContainText('Zatím nemáš uložený recept')
  await expect(page.getByRole('tab', { name: 'Procházet recepty' })).toHaveCount(0)

  const createAction = page.getByRole('link', { name: 'Nový recept' })
  const importAction = page.getByRole('link', { name: 'Importovat z odkazu' })
  const actionsWidth = await createAction.locator('..').evaluate((element) => element.clientWidth)
  const createBounds = (await createAction.boundingBox())!
  const importBounds = (await importAction.boundingBox())!
  expect(createBounds.width).toBeCloseTo(actionsWidth, 0)
  expect(importBounds.width).toBeCloseTo(actionsWidth, 0)
  expect(importBounds.y).toBeGreaterThanOrEqual(createBounds.y + createBounds.height)

  await importAction.click()
  const url = 'https://www.toprecepty.cz/recept/123-jogurt/'
  const recipe = { '@graph': [{
    '@type': ['Thing', 'Recipe'], name: 'Jogurt &amp; mléko', recipeYield: 'Makes 2',
    recipeIngredient: ['0,25 kg testovacího jogurtu', '300ml milk', '1&nbsp;hrnek Testovací jogurt', '10 g Neexistující surovina'],
    recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: 'Smíchej <b>jogurt a mléko</b>.' }] }],
  }] }
  await page.route(url, (request) => request.fulfill({
    contentType: 'text/html',
    headers: { 'access-control-allow-origin': '*' },
    body: `<script type="application/ld+json">${JSON.stringify(recipe)}</script>`,
  }))
  await page.getByRole('textbox', { name: 'Odkaz na recept' }).evaluate((input, link) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', link)
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  }, url)
  await expect(page.getByRole('link', { name: 'Původní recept' })).toHaveAttribute('href', url)
  await expect(page.getByRole('textbox', { name: 'Počet porcí celého receptu' })).toHaveValue('2')
  await expect(page.getByRole('textbox', { name: 'Postup (volitelně)' })).toHaveValue('Smíchej jogurt a mléko.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await expect(page.getByRole('button', { name: 'Uložit recept' })).toBeDisabled()
  await expect(page.getByRole('textbox', { name: 'Množství (g) – 1' })).toHaveValue('250')
  await expect(page.getByRole('textbox', { name: 'Množství (ml) – 2' })).toHaveValue('300')
  await expect(page.getByRole('textbox', { name: 'Množství (g) – 3' })).toHaveValue('')
  const ingredients = page.getByRole('region', { name: 'Suroviny' })
  await expect(ingredients.locator('.ingredient-warning')).toHaveCount(2)
  await expect(ingredients.getByText('Doplň množství v g.')).toBeVisible()
  await expect(ingredients.getByText('Přiřaď potravinu z katalogu.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Množství (g) – 3' }).fill('50')
  await expect(ingredients.locator('.ingredient-warning')).toHaveCount(1)
  await page.getByRole('button', { name: 'Odebrat surovinu 4' }).click()
  await expect(ingredients.locator('.ingredient-warning')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Na jednu porci' })).toContainText('120 kcal')
  await page.getByRole('button', { name: 'Uložit recept' }).click()
  const saved = page.getByRole('link', { name: /^Jogurt & mléko/ })
  await expect(saved).toContainText('120 kcal na porci')
  await saved.click()
  await expect(page.getByRole('textbox', { name: 'Postup (volitelně)' })).toHaveValue('Smíchej jogurt a mléko.')
})

test('pastes ingredients when the recipe website blocks the import', async ({ page }) => {
  const user = await readyUser('recipe-paste-e2e')
  await login(page, user, '/zapis/recepty/novy?import=1')
  await page.route('https://www.allrecipes.com/**', (request) => request.abort())

  await page.getByRole('textbox', { name: 'Odkaz na recept' }).fill('www.allrecipes.com/fluffy-mayo-pancakes-recipe-11979757')
  await page.getByRole('button', { name: 'Načíst recept' }).click()
  await expect(page.getByRole('alert')).toContainText('Prohlížeč stránku přímo nenačetl')
  await page.getByRole('textbox', { name: 'Zkopírované suroviny' }).fill('• 100 g mouky\n\n- 300 ml mléka')
  await page.getByRole('button', { name: 'Přidat suroviny ze seznamu' }).click()

  await expect(page.getByRole('link', { name: 'Původní recept' }))
    .toHaveAttribute('href', 'https://www.allrecipes.com/fluffy-mayo-pancakes-recipe-11979757')
  await expect(page.getByRole('button', { name: /Přiřadit surovinu/ })).toHaveCount(2)
  await expect(page.getByText('100 g mouky')).toBeVisible()
  await expect(page.getByText('300 ml mléka')).toBeVisible()
})

test('imports Toprecepty details from saved HTML after a blocked request', async ({ page }) => {
  const user = await readyUser('recipe-html-e2e')
  const { error } = await user.client.from('foods').insert({
    name: 'Testovací hladká mouka', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 350 },
  })
  expect(error).toBeNull()
  await login(page, user, '/zapis/recepty/novy?import=1')

  const url = 'https://www.toprecepty.cz/recept/123-rohlicky/'
  const html = `<html><head><link rel="canonical" href="${url}"></head><body>
    <h1 class="b-recipe-info__title">Testovací rohlíčky</h1>
    <div id="ingredients">
      <span data-portions-target="portion">2</span>
      <p class="b-ingredients__item"><label class="b-ingredients__label"><b class="u-print">150 g</b>
        <b class="u-no-print"><span data-portions-target="value">300 g</span></b> testovací hladké mouky
      </label></p>
      <p class="b-ingredients__item b-ingredients__item--title"><label class="b-ingredients__label">Na obalení:</label></p>
      <p class="b-ingredients__item"><label class="b-ingredients__label">1/2 balení neznámého cukru</label></p>
    </div>
    <div id="steps"><span class="b-steps__text">Smíchej suroviny.</span><span class="b-steps__text">Vytvaruj rohlíčky.</span>
      <a>Odkaz na další recept</a>
    </div>
    <script>document.body.innerText = 'Executed imported script'</script>
  </body></html>`
  await page.route(url, (request) => request.abort())
  await page.getByRole('textbox', { name: 'Odkaz na recept' }).fill(url)
  await page.getByRole('button', { name: 'Načíst recept' }).click()
  const source = page.getByRole('link', { name: 'Otevřít recept na webu' })
  await expect(source).toBeVisible()
  await expect(source).toHaveAttribute('href', url)
  await expect(page.getByText(/stiskni Ctrl\+S/)).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Nahrát soubor s HTML' }).click()
  await (await chooser).setFiles({ name: 'rohlicky.html', mimeType: 'text/html', buffer: Buffer.from(html) })

  await expect(page.getByRole('textbox', { name: 'Název receptu' })).toHaveValue('Testovací rohlíčky')
  await expect(page.getByRole('textbox', { name: 'Počet porcí celého receptu' })).toHaveValue('2')
  await expect(page.getByRole('textbox', { name: 'Množství (g) – 1' })).toHaveValue('300')
  await expect(page.getByRole('link', { name: 'Původní recept' })).toHaveAttribute('href', url)
  await expect(page.getByRole('textbox', { name: 'Postup (volitelně)' })).toHaveValue('1. Smíchej suroviny.\n\n2. Vytvaruj rohlíčky.')
  await expect(page.locator('.ingredient-warning')).toHaveCount(1)
  await expect(page.getByText('1/2 balení neznámého cukru')).toBeVisible()
})
