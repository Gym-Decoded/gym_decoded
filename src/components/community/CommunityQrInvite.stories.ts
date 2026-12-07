import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import CommunityQrInvite from './CommunityQrInvite.vue'
import sampleQrUrl from '../../assets/community/sample-qr-code.svg'

const meta = {
  title: 'Community/CommunityQrInvite',
  component: CommunityQrInvite,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1793' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { name: 'Tomáš', handle: '@tomas' },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityQrInvite>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const invite = canvas.getByRole('region', { name: 'Můj QR kód' })
    await expect(getComputedStyle(invite).backgroundColor).toBe('rgb(255, 255, 255)')
    const title = canvas.getByRole('heading', { name: 'Můj QR kód' })
    await expect(getComputedStyle(title).fontSize).toBe('18px')
    await expect(getComputedStyle(title).textAlign).toBe('center')
    await expect(getComputedStyle(canvas.getByText('Tomáš · @tomas')).color).toBe('rgb(99, 105, 121)')
    await expect(getComputedStyle(canvas.getByText(/Druhý člověk kód načte/)).color).toBe('rgb(118, 129, 152)')

    const qr = canvas.getByRole<HTMLImageElement>('img', { name: 'QR kód pro přidání: @tomas' })
    await waitFor(() => expect(qr.naturalWidth).toBe(184))
    await expect(qr.getBoundingClientRect().width).toBe(184)
    await expect(qr.getBoundingClientRect().height).toBe(184)
    // Figma rounds each 1.2 line height to whole pixels.
    await expect(Math.abs(invite.getBoundingClientRect().height - 299)).toBeLessThan(1)
  },
}

export const CustomCode: Story = {
  args: { name: 'Nela', handle: '@nelabrezova', qrSrc: sampleQrUrl },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Nela · @nelabrezova')).toBeInTheDocument()
    const qr = canvas.getByRole('img', { name: 'QR kód pro přidání: @nelabrezova' })
    await expect(qr).toHaveAttribute('src', sampleQrUrl)
  },
}
