import { expect, test } from '@playwright/test'
import { login, readyUser } from './helpers'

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
