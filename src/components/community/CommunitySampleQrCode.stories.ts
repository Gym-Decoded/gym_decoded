import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import CommunitySampleQrCode from './CommunitySampleQrCode.vue'

const meta = {
  title: 'Community/CommunitySampleQrCode',
  component: CommunitySampleQrCode,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=395-1822' },
  },
} satisfies Meta<typeof CommunitySampleQrCode>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const img = canvas.getByRole<HTMLImageElement>('img', { name: 'Ukázkový QR kód' })
    await expect(img.getAttribute('src')).toMatch(/sample-qr-code\.svg/)
    await waitFor(() => expect(img.naturalWidth).toBe(184))
    const rect = img.getBoundingClientRect()
    await expect(rect.width).toBe(184)
    await expect(rect.height).toBe(184)
  },
}
