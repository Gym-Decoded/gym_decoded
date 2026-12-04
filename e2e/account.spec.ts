import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { admin, expectAccessible, latestMail, login, readyUser, sql } from './helpers'

test.describe('account and onboarding (#3, #4, #7)', () => {
  test('private pages redirect to sign-in and unknown paths show 404', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Kalorický a tréninkový deník' })).toBeVisible()
    await page.getByRole('link', { name: 'Otevřít aplikaci' }).click()
    await expect(page).toHaveURL(/\/vitej$/)
    await expect(page.getByRole('link', { name: 'Vytvořit účet zdarma' })).toBeVisible()
    await page.getByRole('button', { name: 'Snímek 3 ze 3' }).click()
    await expect(page.getByText('Každý krok se počítá.')).toBeVisible()
    await expectAccessible(page)
    await page.getByRole('link', { name: 'Přihlásit se' }).click()
    await expect(page).toHaveURL(/\/prihlaseni/)

    await page.goto('/statistiky')
    await expect(page).toHaveURL(/\/prihlaseni\?redirect=(%2F|\/)statistiky/)
    await expect(page.getByRole('heading', { name: 'Přihlášení' })).toBeVisible()
    await expectAccessible(page)

    const notFound = await page.goto('/neexistuje')
    expect(notFound?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Stránka nenalezena' })).toBeVisible()

    await page.goto('/o-aplikaci#zdroje')
    await expect(page.getByRole('link', { name: 'Open Database License (ODbL)' })).toBeVisible()
  })

  test('fits the entire verification code and submit button in the viewport', async ({ page }) => {
    await page.goto('/potvrzeni?email=layout@example.test')
    await expect(page.getByRole('group', { name: 'Ověřovací kód' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Ověřit e-mail' })).toBeInViewport({ ratio: 1 })
  })

  test('registers, confirms the e-mail, finishes onboarding and keeps the session after reload', async ({ page }) => {
    const email = `e2e-${randomUUID().slice(0, 8)}@example.test`
    const password = `Heslo-${randomUUID().slice(0, 8)}`

    await page.goto('/registrace')
    await page.getByRole('link', { name: 'Pokračovat e-mailem' }).click()
    await expect(page).toHaveURL(/\/registrace\/email/)
    await page.getByRole('button', { name: 'Pokračovat k nastavení' }).click()
    await expect(page.getByText('Zadej platný e-mail.')).toBeVisible()
    await page.getByLabel('E-mail').fill(email)
    await page.getByLabel('Heslo', { exact: true }).fill(password)
    await page.getByLabel('Potvrdit heslo').fill(`${password}x`)
    await page.getByRole('button', { name: 'Pokračovat k nastavení' }).click()
    await expect(page.getByText('Hesla se neshodují.')).toBeVisible()
    await page.getByLabel('Potvrdit heslo').fill(password)
    await page.getByRole('button', { name: 'Pokračovat k nastavení' }).click()
    await expect(page).toHaveURL(/\/potvrzeni/)
    await expect(page.getByText(email)).toBeVisible()

    const mail = await latestMail(email)
    const code = mail.text.match(/\b(\d{6})\b/)?.[1]
    expect(code).toBeTruthy()
    await page.getByRole('button', { name: 'Ověřit e-mail' }).click()
    await expect(page.getByText('Doplň všech šest číslic kódu.')).toBeVisible()
    await page.getByLabel('Číslice 1 z 6').fill(code!)
    await expect(page.getByLabel('Číslice 6 z 6')).toHaveValue(code!.slice(-1))
    await page.getByRole('button', { name: 'Ověřit e-mail' }).click()
    await expect(page.getByRole('heading', { name: 'E-mail je ověřený!' })).toBeVisible()
    await expectAccessible(page)
    await page.getByRole('link', { name: 'Pokračovat k nastavení' }).click()
    await expect(page).toHaveURL(/\/uvod/)

    const next = page.getByRole('button', { name: 'Pokračovat', exact: true })
    const nameField = page.getByLabel('Jméno nebo přezdívka')
    await nameField.focus()
    const focusFits = await nameField.evaluate((field) => {
      const scrollport = field.closest('.onboarding__scroll')!.getBoundingClientRect()
      const bounds = field.getBoundingClientRect()
      const style = getComputedStyle(field)
      const outlineWidth = parseFloat(style.outlineWidth)
      const outset = outlineWidth + parseFloat(style.outlineOffset)
      return outlineWidth > 0 && bounds.left - outset >= scrollport.left && bounds.right + outset <= scrollport.right
    })
    expect(focusFits).toBe(true)
    await next.click()
    await expect(page.getByRole('alert')).toHaveText('Doplň jméno nebo přezdívku.')
    await nameField.fill('Alex')
    await next.click()
    await page.getByText('Zhubnout', { exact: true }).click()
    await expect(page.getByRole('checkbox', { name: 'Přibrat' })).toBeDisabled()
    await expect(page.getByRole('checkbox', { name: 'Udržet si hmotnost' })).toBeDisabled()
    await page.getByText('Nabrat svaly', { exact: true }).click()
    await page.getByText('Zhubnout', { exact: true }).click()
    await page.getByText('Přibrat', { exact: true }).click()
    await expect(page.getByRole('checkbox', { name: 'Zhubnout' })).toBeDisabled()
    await next.click()
    await expect(page.getByRole('heading', { name: /První velký krok/ })).toBeVisible()
    await next.click()
    await expect(page.getByRole('heading', { name: /Malé návyky/ })).toBeVisible()
    await next.click()
    await page.getByText('Často', { exact: true }).click()
    await next.click()
    await expect(page.getByRole('heading', { name: 'Jsi pravidelný plánovač.' })).toBeVisible()
    await next.click()
    await page.getByText('Aktivní', { exact: true }).click()
    await next.click()
    await page.getByText('Žena', { exact: true }).click()
    await page.getByLabel('Kolik ti je let?').fill('29')
    await page.getByLabel('Kde žiješ?').selectOption('SK')
    await next.click()
    await page.getByLabel('Jak jsi vysoký/á?').fill('170')
    await page.getByLabel('Kolik vážíš?').fill('64,5')
    await next.click()
    await page.getByRole('button', { name: 'Pokračovat bez kódu' }).click()
    await next.click()
    await expect(page.getByRole('alert')).toHaveText('Pro pokračování potvrď podmínky používání.')
    await page.getByText('Souhlasím s podmínkami používání', { exact: true }).click()
    await next.click()
    await page.getByRole('button', { name: 'Pokračovat bez personalizace' }).click()
    await expect(page.getByRole('heading', { name: 'Tvůj výchozí denní plán' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Účet je vytvořený!' })).toBeVisible()
    await page.getByRole('button', { name: 'Otevřít deník' }).click()
    await expect(page).toHaveURL(/\/denik/)

    await page.reload()
    await expect(page).toHaveURL(/\/denik/)

    const [account] = await sql<{ id: string }>('select id from auth.users where email = $1', [email])
    const { data } = await admin.from('profile_details')
      .select('goals, meal_planning, activity_level, country_code, height_cm, personalization_consent, onboarding_completed_at, terms_accepted_at')
      .eq('user_id', account!.id).single()
    expect(data).toMatchObject({
      goals: ['build_muscle', 'gain_weight'], meal_planning: 'often', activity_level: 'active', country_code: 'SK',
      height_cm: 170, personalization_consent: false,
    })
    expect(data!.onboarding_completed_at).toBeTruthy()
    expect(data!.terms_accepted_at).toBeTruthy()
  })

  test('opens the diary from home when signed in and protects pages after sign-out', async ({ page }) => {
    const user = await readyUser('signout')
    await login(page, user, '/nastaveni')
    await page.goto('/')
    await expect(page).toHaveURL(/\/denik$/)
    await expect(page.getByRole('button', { name: 'Nastavení účtu' })).toBeVisible()

    await page.goto('/nastaveni')
    await page.getByRole('button', { name: 'Odhlásit se' }).click()
    await expect(page).toHaveURL(/\/prihlaseni/)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Kalorický a tréninkový deník' })).toBeVisible()
    await expect(page).toHaveURL('/')

    await page.goto('/denik')
    await expect(page).toHaveURL(/\/vitej$/)
    await page.goto('/trenink')
    await expect(page).toHaveURL(/\/prihlaseni\?redirect=/)
  })
})

test.describe('navigation shell (#3, #34)', () => {
  test('welcome carousel advances every 5 s, wraps around and keeps the buttons on small phones', async ({ page, isMobile }) => {
    await page.clock.install()
    await page.goto('/vitej')
    await expect(page.getByText('Připravený na svůj první pokrok?')).toBeVisible()
    await page.clock.runFor(5000)
    await expect(page.getByText('Objev, co ti dává energii.')).toBeVisible()
    await page.clock.runFor(5000)
    await expect(page.getByText('Každý krok se počítá.')).toBeVisible()
    await page.clock.runFor(5000)
    await expect(page.getByText('Připravený na svůj první pokrok?')).toBeVisible()

    if (isMobile) {
      // iPhone SE, then the same phone with Safari's toolbars visible.
      for (const height of [667, 553]) {
        await page.setViewportSize({ width: 375, height })
        await expect(page.getByRole('link', { name: 'Přihlásit se' })).toBeInViewport({ ratio: 1 })
        await expect(page.getByRole('link', { name: 'Vytvořit účet zdarma' })).toBeInViewport({ ratio: 1 })
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height)
      }
    }
  })
  test('uses the sidebar on desktop and the bottom bar on mobile', async ({ page, isMobile }) => {
    const user = await readyUser('nav')
    await login(page, user)
    const nav = page.getByRole('navigation', { name: 'Hlavní navigace' }).filter({ visible: true })
    await expect(nav).toHaveCount(1)
    await nav.getByRole('link', { name: 'Trénink' }).or(nav.getByRole('button', { name: 'Trénink' })).first().click()
    await expect(page).toHaveURL(/\/trenink/)
    await expect(page.getByRole('heading', { name: 'Trénink', level: 1 })).toBeVisible()
    if (!isMobile) await expect(nav.getByText('Nastavení')).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(/\/denik/)
    await expectAccessible(page)
  })
})
