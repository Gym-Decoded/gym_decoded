import AxeBuilder from '@axe-core/playwright'
import { test as base, expect, type Page } from '@playwright/test'
import { admin, createUser, sql, type TestUser } from '../tests/integration/env'
import { MAILPIT_URL } from '../tests/stack'

export { admin, expect, sql }
export type { TestUser }

const accounts = new Set<string>()

/** Deletes the account with this e-mail once the worker's tests have finished. */
export function cleanUpAccount(email: string) {
  accounts.add(email)
}

export const test = base.extend<object, { cleanUpAccounts: void }>({
  cleanUpAccounts: [async ({}, use) => {
    await use()
    const rows = await sql<{ id: string }>('select id from auth.users where email = any($1)', [[...accounts]])
    await Promise.all(rows.map(({ id }) => admin.auth.admin.deleteUser(id)))
  }, { scope: 'worker', auto: true }],
})

/** Confirmed account that already finished onboarding, with a daily target. */
export async function readyUser(label: string): Promise<TestUser> {
  const user = await createUser(label)
  cleanUpAccount(user.email)
  const done = await admin.from('profile_details').update({ onboarding_completed_at: new Date().toISOString(), timezone: 'Europe/Prague' }).eq('user_id', user.id)
  if (done.error) throw done.error
  const target = await admin
    .from('nutrition_targets')
    .insert({ user_id: user.id, effective_from: '2026-01-01', energy_kcal: 2200, protein_g: 140, carbs_g: 240, fat_g: 70, water_ml: 2500, source: 'manual' })
  if (target.error) throw target.error
  return user
}

export async function login(page: Page, user: Pick<TestUser, 'email' | 'password'>, path = '/denik') {
  await page.goto(`/prihlaseni?redirect=${encodeURIComponent(path)}`)
  await page.getByLabel('E-mail').fill(user.email)
  await page.getByLabel('Heslo').fill(user.password)
  await page.getByRole('button', { name: 'Přihlásit se' }).click()
  await expect(page).toHaveURL(new RegExp(`${path.replace(/[/?]/g, '\\$&')}`))
}

/** Latest e-mail Supabase Auth sent to `to` through the local Mailpit inbox. */
export async function latestMail(to: string): Promise<{ text: string }> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)
    const body = (await search.json()) as { messages: { ID: string }[] }
    if (body.messages?.length) {
      const message = await fetch(`${MAILPIT_URL}/api/v1/message/${body.messages[0]!.ID}`)
      const json = (await message.json()) as { Text: string }
      return { text: json.Text }
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`No e-mail for ${to}`)
}

/**
 * Fails on serious or critical WCAG A/AA violations. Colour contrast of the Figma tokens
 * (#6b7894 on #f8f9fc = 4.2:1, #768198 on white = 3.91:1) awaits a design decision (#34) and is reported separately.
 */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['color-contrast']).analyze()
  const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(blocking.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} – ${n.failureSummary ?? ''}`))).toEqual([])
}
