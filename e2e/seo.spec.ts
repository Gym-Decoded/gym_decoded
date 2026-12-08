import { expect, test } from '@playwright/test'
import { indexablePages } from '../src/seo/pages'

const origin = 'https://gym-decoded.example'

test('public pages are discoverable and contain their unique content without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    const map = await context.request.get('/sitemap.xml')
    expect(map.status()).toBe(200)
    const locations = (await map.text()).match(/(?<=<loc>).*?(?=<\/loc>)/g)
    expect(locations).toEqual(indexablePages.map(({ path }) => new URL(path, origin).href))

    const robots = await context.request.get('/robots.txt')
    expect(robots.status()).toBe(200)
    expect(await robots.text()).toContain(`Sitemap: ${origin}/sitemap.xml`)

    for (const entry of indexablePages) {
      expect((await page.goto(entry.path))?.status()).toBe(200)
      const canonical = new URL(entry.path, origin).href
      await expect(page).toHaveTitle(entry.title)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', entry.description)
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow, max-image-preview:large')
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical)
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical)
      const graph = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)
      expect(graph['@graph']).toContainEqual(expect.objectContaining({ '@type': 'WebPage', url: canonical }))
    }

    await expect(page.getByRole('link', { name: 'Open Database License (ODbL)' })).toBeVisible()
    await page.goto('/')
    await expect(page.getByRole('group', { name: /ze 3/ })).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Jídlo' })).toBeHidden()
    const image = await context.request.get('/seo/gym-decoded-share.jpg')
    expect(image.ok()).toBe(true)
    expect(image.headers()['content-type']).toContain('image/jpeg')
  } finally {
    await context.close()
  }
})

test('private routes send noindex, duplicates redirect and missing paths return 404', async ({ request }) => {
  const appPaths = ['/vitej', '/prihlaseni?redirect=/denik', '/denik', '/registrace',
    '/obchod/produkt/tricko-core', '/trenink/historie/42']
  for (const path of appPaths) {
    const response = await request.get(path)
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<meta[^>]+name="robots"[^>]+content="noindex"/)
    expect(html).not.toContain('rel="canonical"')
  }

  for (const suffix of ['/', '/index.html', '.html']) {
    const alias = await request.get(`/funkce/kaloricky-denik${suffix}?ref=test`, { maxRedirects: 0 })
    expect(alias.status()).toBe(308)
    expect(alias.headers().location).toBe('/funkce/kaloricky-denik?ref=test')
  }

  for (const path of ['/nenalezena', '/funkce/nenalezena', '/trenink/historie/abc']) {
    const response = await request.get(path)
    expect(response.status()).toBe(404)
    expect(await response.text()).toContain('Stránka nenalezena')
  }
})

test('hero slideshow switches photos from the tabs and can be paused', async ({ page }) => {
  await page.goto('/')
  const slides = page.getByRole('group', { name: /ze 3/ })
  await expect(slides.filter({ visible: true })).toHaveCount(3)
  await page.getByRole('button', { name: 'Jídlo' }).click()
  await expect(page.getByRole('button', { name: 'Jídlo' })).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('group', { name: '2 ze 3: Jídlo' })).toHaveJSProperty('inert', false)
  await expect(page.getByRole('group', { name: '1 ze 3: Trénink' })).toHaveJSProperty('inert', true)
  // A mouse click leaves focus on the tab; autoplay must keep running.
  await expect(page.locator('[data-slides]')).not.toHaveClass(/is-paused/)

  await page.getByRole('button', { name: 'Pozastavit prezentaci' }).click()
  await expect(page.getByRole('button', { name: 'Spustit prezentaci' })).toBeVisible()
  await expect(page.locator('[data-slides]')).toHaveClass(/is-paused/)
})

test('homepage HTML served on a different path does not start a session check', async ({ page, request }) => {
  const homepage = await request.get('/')
  await page.route('**/denik', (route) => route.fulfill({ response: homepage }))
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = function (key) {
      if (key.endsWith('-auth-token')) document.documentElement.dataset.sessionChecked = 'true'
      return getItem.call(this, key)
    }
  })

  await page.goto('/denik')
  await expect(page.getByRole('heading', { name: 'Kalorický a tréninkový deník' })).toBeVisible()
  expect(await page.locator('html').getAttribute('data-session-checked')).toBeNull()
})
