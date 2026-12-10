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
  await page.getByRole('navigation', { name: 'Moje jídla a recepty' }).getByRole('link', { name: 'Moje recepty' }).click()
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

test('lists only personal recipes and confirms ingredients from an imported link', async ({ page, isMobile }) => {
  const user = await readyUser('recipe-import-e2e')
  const { error } = await user.client.from('foods').insert({
    name: 'Testovací jogurt', kind: 'food', base_unit: 'g', nutrients: { 'energy-kcal': 60 },
  })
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
  await page.route('**/functions/v1/import-recipe', (request) => request.fulfill({ json: {
    name: 'Jogurt z webu', servings: 2, ingredients: ['250 g Testovací jogurt'], sourceUrl: url,
  } }))
  await page.getByRole('textbox', { name: 'Odkaz na recept' }).fill(url)
  await page.getByRole('button', { name: 'Načíst suroviny' }).click()
  await expect(page.getByRole('link', { name: 'Původní recept' })).toHaveAttribute('href', url)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await expect(page.getByRole('button', { name: 'Uložit recept' })).toBeDisabled()
  await page.getByRole('button', { name: 'Přiřadit surovinu 1' }).click()
  await page.getByRole('button', { name: 'Vybrat Testovací jogurt' }).click()
  await expect(page.getByRole('textbox', { name: 'Množství (g) – 1' })).toHaveValue('250')
  await expect(page.getByRole('region', { name: 'Na jednu porci' })).toContainText('75 kcal')
  await page.getByRole('button', { name: 'Uložit recept' }).click()
  await expect(page.getByRole('link', { name: /^Jogurt z webu/ })).toContainText('75 kcal na porci')
})
