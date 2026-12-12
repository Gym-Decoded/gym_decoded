import { expect, login, readyUser, test } from './helpers'

test('shares an invitation under the QR scanner and sends the request after sign-in', async ({ browser, page }) => {
  const inviter = await readyUser('share-invite-e2e')
  const recipient = await readyUser('open-invite-e2e')
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: ShareData) => { document.documentElement.dataset.sharedInvite = data.url },
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (value: string) => { document.documentElement.dataset.copiedInvite = value } },
    })
  })
  await login(page, inviter, '/komunita?tab=requests')
  const scan = page.getByRole('button', { name: 'Naskenovat QR kód' })
  const share = page.getByRole('button', { name: 'Sdílet pozvánku' })
  await expect(share).toBeVisible()
  expect((await share.boundingBox())!.y).toBeGreaterThan((await scan.boundingBox())!.y)
  await share.click()

  const dialog = page.getByRole('dialog', { name: 'Sdílet pozvánku' })
  await expect(dialog).toBeVisible()
  const url = new URL(await dialog.getByLabel('Odkaz na pozvánku').inputValue())
  const target = url.pathname + url.search
  expect(target).toMatch(/^\/pozvanka\/[A-Z0-9]+\?pridat=1$/)
  expect(new URL((await dialog.getByRole('link', { name: 'WhatsApp' }).getAttribute('href'))!).searchParams.get('text')).toContain(url.href)
  expect(new URL((await dialog.getByRole('link', { name: 'Facebook' }).getAttribute('href'))!).searchParams.get('u')).toBe(url.href)
  await dialog.getByRole('button', { name: 'Zkopírovat odkaz' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Odkaz zkopírován.')
  await expect(page.locator('html')).toHaveAttribute('data-copied-invite', url.href)
  await dialog.getByRole('button', { name: 'Sdílet přes aplikaci…' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-shared-invite', url.href)
  await page.keyboard.press('Escape')
  await expect(share).toBeFocused()

  await page.goto(target)
  await expect(page.getByText('Tohle je tvoje vlastní pozvánka.')).toBeVisible()

  const guest = await browser.newContext({ baseURL: new URL(page.url()).origin })
  try {
    const invite = await guest.newPage()
    await invite.goto(target)
    await expect(invite.getByRole('heading', { name: 'Přihlášení' })).toBeVisible()
    expect(new URL(invite.url()).searchParams.get('redirect')).toBe(target)
    await invite.getByRole('link', { name: 'Nemáš účet? Zaregistrovat se' }).click()
    await invite.getByRole('link', { name: 'Pokračovat e-mailem' }).click()
    expect(new URL(invite.url()).searchParams.get('redirect')).toBe(target)
    await invite.getByRole('link', { name: 'Zvolit jiný způsob' }).click()
    await invite.getByRole('link', { name: 'Máš účet? Přihlásit se' }).click()
    expect(new URL(invite.url()).searchParams.get('redirect')).toBe(target)

    await invite.getByLabel('E-mail').fill(recipient.email)
    await invite.getByLabel('Heslo', { exact: true }).fill(recipient.password)
    await invite.getByRole('button', { name: 'Přihlásit se' }).click()
    await expect(invite.getByText('Žádost je odeslaná, čeká na přijetí.')).toBeVisible()
    await expect(invite).toHaveURL(url.pathname)
    await invite.goto(target)
    await expect(invite.getByText('Žádost je odeslaná, čeká na přijetí.')).toBeVisible()
  } finally {
    await guest.close()
  }
  await page.goto('/komunita?tab=requests')
  await expect(page.getByRole('button', { name: 'Přijmout', exact: true })).toHaveCount(1)
})

test('shows an invite QR code and opens the camera only when requested', async ({ page }) => {
  const user = await readyUser('qr-camera-e2e')
  await login(page, user, '/komunita/pridat')
  await page.evaluate(() => {
    const root = document.documentElement
    root.dataset.cameraRequests = '0'
    navigator.mediaDevices.getUserMedia = async () => {
      const request = Number(root.dataset.cameraRequests) + 1
      root.dataset.cameraRequests = String(request)

      const frame = document.createElement('canvas')
      frame.width = frame.height = 384
      const context = frame.getContext('2d')!
      context.fillStyle = 'white'
      context.fillRect(0, 0, frame.width, frame.height)
      if (request === 2) {
        const code = document.querySelector<HTMLImageElement>('.community-qr-invite img')!
        context.drawImage(code, 54, 54, 276, 276)
      }
      return frame.captureStream()
    }
  })

  await page.getByRole('tab', { name: 'QR kód', exact: true }).click()
  const invite = page.getByRole('region', { name: 'Můj QR kód' })
  await expect(invite.getByRole('img')).toBeVisible()
  const scan = page.getByRole('button', { name: 'Naskenovat QR kód', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Naskenovat QR kód' })
  await expect(dialog).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('data-camera-requests', '0')

  await scan.click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('status')).toHaveText('Namiř kameru na QR kód přítele.')
  const track = await dialog.locator('video').evaluateHandle((video: HTMLVideoElement) =>
    (video.srcObject as MediaStream).getVideoTracks()[0]!,
  )
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(scan).toBeFocused()
  await expect.poll(() => track.evaluate((value) => value.readyState)).toBe('ended')
  await track.dispose()

  await scan.click()
  await expect(page.getByText('Tohle je tvoje vlastní pozvánka.')).toBeVisible()
})
