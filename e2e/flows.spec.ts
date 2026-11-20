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
    await expect(page.getByText(food!.name).first()).toBeVisible()

    await page.reload()
    await expect(page.getByText(food!.name).first()).toBeVisible()

    await page.goto('/zapis/jidlo?cast=breakfast')
    await page.getByRole('tab', { name: /Pití/ }).click()
    await page.getByRole('searchbox').fill('Voda')
    await page.getByRole('link', { name: /^Voda/ }).first().click()
    await page.getByRole('button', { name: 'Přidat do deníku' }).click()
    await expect(page).toHaveURL(/\/denik/)
    await page.reload()
    await expect(page.getByText(/250\s*ml/).first()).toBeVisible()

    const rows = await sql<{ n: string }>(`select count(*) as n from public.food_log_entries where user_id = $1`, [user.id])
    expect(Number(rows[0]!.n)).toBe(2)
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
})

test.describe('workout flow (#19, #20, #42)', () => {
  test('builds a routine, trains it set by set and shows the recovery countdown', async ({ page }) => {
    const user = await readyUser('workout-e2e')
    await login(page, user, '/trenink/novy')
    await page.getByLabel('Název tréninku').fill('Push den')
    await page.getByRole('button', { name: '+ Přidat cviky' }).click()
    await page.getByRole('button', { name: /^Vybrat cvik / }).first().click()
    await page.getByRole('button', { name: /^Přidat vybrané \(1\)/ }).click()
    await page.getByRole('button', { name: 'Uložit trénink' }).click()
    await expect(page).toHaveURL(/\/trenink\/\d+$/)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Push den' })).toBeVisible()

    await page.getByRole('button', { name: 'Spustit trénink' }).click()
    await expect(page).toHaveURL(/\/trenink\/probiha/)
    await page.getByLabel('Skutečná opakování').fill('8')
    await page.getByRole('button', { name: 'Zapsat sérii 1' }).click()
    await expect(page.getByRole('button', { name: 'Zapsat sérii 2' })).toBeVisible()

    // A reload in the middle of a session restores it from the server.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Zapsat sérii 2' })).toBeVisible()

    await page.getByRole('button', { name: 'Dokončit trénink' }).click()
    await page.getByRole('button', { name: /Dokončit/ }).last().click()
    await expect(page.getByRole('heading', { name: 'Trénink dokončen' })).toBeVisible()

    await page.goto('/trenink')
    await expect(page.getByText(/Zbývají 3 dny|Zbývá/).first()).toBeVisible()
  })
})
