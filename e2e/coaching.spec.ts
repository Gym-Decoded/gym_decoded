import { admin, expect, expectAccessible, login, readyUser, test } from './helpers'
import { addDays, todayIn } from '../src/lib/dates'

test('a client requests coaching, sets access, and gets the trainer’s entries in their own diary', async ({ browser, page }) => {
  const [trainer, client] = await Promise.all([readyUser('training-e2e'), readyUser('client-e2e')])
  const today = todayIn('Europe/Prague')
  const weights = await admin.from('weight_entries').insert([
    { user_id: client.id, measured_on: addDays(today, -10), weight_kg: 81 },
    { user_id: client.id, measured_on: today, weight_kg: 79.5 },
  ])
  expect(weights.error).toBeNull()
  const { data: trainerProfile } = await admin.from('profiles').select('username').eq('id', trainer.id).single()
  const tag = `@${trainerProfile!.username}`
  const clientPage = await browser.newPage()
  const communityTabs = page.getByRole('tablist', { name: 'Komunita' })
  const clientsTab = communityTabs.getByRole('tab', { name: 'Klienti', exact: true })

  try {
    await login(page, trainer, '/komunita')
    await expect(communityTabs.getByRole('tab', { name: 'Feed', exact: true })).toBeVisible()
    await expect(clientsTab).toHaveCount(0)
    await page.goto('/nastaveni')
    await page.getByRole('button', { name: /Trenérská spolupráce/ }).click()
    const coachMode = page.getByRole('switch', { name: 'Trenérský režim' })
    await expect(coachMode).toHaveAttribute('aria-checked', 'false')
    await coachMode.click()
    await expect(coachMode).toHaveAttribute('aria-checked', 'true')

    await login(clientPage, client, '/nastaveni/trener')
    await clientPage.getByRole('textbox', { name: 'Tag trenéra' }).fill(tag)
    await clientPage.getByRole('button', { name: 'Vyhledat', exact: true }).click()
    await clientPage.getByRole('button', { name: 'Požádat o spolupráci' }).click()
    await expect(clientPage.getByText('Čeká na přijetí', { exact: true })).toBeVisible()

    await page.getByRole('link', { name: /Přejít na klienty|Klienti a žádosti/ }).click()
    await expect(clientsTab).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('button', { name: /Přijmout žádost od/ }).click()
    const clientCard = page.getByRole('link', { name: /Tréninky.*Bez přístupu/ })
    await clientCard.click()
    await expect(page.getByText('Klient tréninky nesdílí')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Přidat trénink' })).toHaveCount(0)

    const clientDiaryUrl = new URL(page.url())
    const relationshipId = clientDiaryUrl.pathname.split('/').pop()
    const requestedRelationships: unknown[] = []
    page.on('request', (request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === '/rest/v1/rpc/get_coaching_day') {
        requestedRelationships.push(request.postDataJSON().p_relationship_id)
      }
    })
    await page.getByRole('navigation', { name: 'Hlavní navigace' }).filter({ visible: true })
      .getByRole('link', { name: 'Deník', exact: true }).click()
    await expect(page).toHaveURL(/\/denik$/)
    await page.goBack()
    await expect(page).toHaveURL(clientDiaryUrl.toString())
    await expect(page.getByText('Klient tréninky nesdílí')).toBeVisible()
    expect(new Set(requestedRelationships)).toEqual(new Set([relationshipId]))

    await clientPage.reload()
    await clientPage.getByRole('button', { name: 'Nastavit přístup' }).click()
    const permissions = clientPage.getByRole('dialog', { name: 'Přístup trenéra' })
    await permissions.getByLabel('Tréninky').selectOption('read')
    await permissions.getByLabel('Jídelníček').selectOption('write')
    await permissions.getByRole('button', { name: 'Uložit přístup' }).click()
    await expect(permissions).toBeHidden()
    await page.reload()
    await expect(page.getByText('Jen prohlížet', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Přidat trénink' })).toHaveCount(0)
    await page.getByRole('tab', { name: 'Jídelníček' }).click()
    await page.getByRole('button', { name: 'Přidat jídlo' }).click()
    const foodDialog = page.getByRole('dialog', { name: 'Přidat jídlo' })
    await foodDialog.getByRole('searchbox', { name: 'Potravina' }).fill('Voda')
    await foodDialog.getByRole('button', { name: 'Vyhledat' }).click()
    await foodDialog.getByRole('button', { name: 'Voda', exact: true }).click()
    await foodDialog.getByLabel('Množství').fill('250')
    await foodDialog.getByRole('button', { name: 'Zapsat do jídelníčku' }).click()
    await expect(page.getByText('250 ml')).toBeVisible()

    await clientPage.getByRole('button', { name: 'Nastavit přístup' }).click()
    await permissions.getByLabel('Tréninky').selectOption('write')
    await permissions.getByRole('button', { name: 'Uložit přístup' }).click()
    await expect(permissions).toBeHidden()
    await page.reload()
    await page.getByRole('button', { name: 'Přidat trénink' }).click()
    const workoutDialog = page.getByRole('dialog', { name: 'Přidat trénink' })
    await workoutDialog.getByLabel('Název tréninku').fill('Kondiční trénink')
    await workoutDialog.getByLabel('Délka tréninku').fill('40')
    await workoutDialog.getByRole('button', { name: 'Zapsat trénink' }).click()
    await expect(page.getByText('Kondiční trénink')).toBeVisible()
    await expectAccessible(page)

    await page.getByRole('tab', { name: 'Statistiky' }).click()
    await expect(page.getByText('Klient váhu nesdílí.')).toBeVisible()
    await expect(page.getByText('Dokončené tréninky')).toBeVisible()
    await expect(page.getByText(/Denní průměr · 1 den se zápisem/)).toBeVisible()

    await clientPage.getByRole('button', { name: 'Nastavit přístup' }).click()
    const shareWeight = permissions.getByRole('switch', { name: 'Sdílet váhu' })
    await expect(shareWeight).toHaveAttribute('aria-checked', 'false')
    await shareWeight.click()
    await permissions.getByRole('button', { name: 'Uložit přístup' }).click()
    await expect(permissions).toBeHidden()
    await page.reload()
    await page.getByRole('tab', { name: 'Statistiky' }).click()
    await expect(page.getByRole('img', { name: /Tělesná hmotnost v čase: 2 záznamů/ })).toBeVisible()
    await expect(page.getByText('79,5 kg', { exact: true })).toBeVisible()
    await expect(page.getByText(/^[−-]1,5 kg$/)).toBeVisible()
    await page.getByRole('button', { name: '7 dní', exact: true }).click()
    await expect(page.getByRole('img', { name: /Tělesná hmotnost v čase: 1 záznam/ })).toBeVisible()
    await expect(page.getByText('Změna v období')).toHaveCount(0)
    await expect(page.getByLabel('Datum deníku')).toHaveCount(0)
    await expectAccessible(page)

    await clientPage.goto('/trenink/historie')
    await expect(clientPage.getByText('Kondiční trénink')).toBeVisible()
    await clientPage.goto('/denik')
    await expect(clientPage.getByText('Voda', { exact: true })).toBeVisible()
  } finally {
    await clientPage.close()
  }
})
