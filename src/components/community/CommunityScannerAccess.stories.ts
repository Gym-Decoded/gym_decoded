import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityScannerAccess from './CommunityScannerAccess.vue'

const meta = {
  title: 'Community/CommunityScannerAccess',
  component: CommunityScannerAccess,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1800' },
  },
  globals: { backgrounds: { value: 'surface' } },
  argTypes: { source: { control: 'inline-radio', options: ['camera', 'image'] } },
  args: { onActivate: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityScannerAccess>

export default meta
type Story = StoryObj<typeof meta>

/** Zdroj=Fotoaparát */
export const Camera: Story = {
  args: { source: 'camera' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1801' },
  },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const card = canvas.getByRole('region', { name: 'Povol přístup k fotoaparátu' })
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(Math.abs(card.getBoundingClientRect().height - 325)).toBeLessThan(1)
    await expect(getComputedStyle(canvas.getByRole('heading')).fontSize).toBe('16px')
    await expect(canvas.getByText(/Snímek se neukládá ani neodesílá/)).toBeInTheDocument()
    await expect(canvasElement.querySelector('.community-scanner-access__badge [data-icon="camera"]')).toBeInTheDocument()

    const preview = canvas.getByRole('button', { name: 'Povolit fotoaparát' })
    await expect(getComputedStyle(preview).backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(preview.getBoundingClientRect().height).toBe(152)
    await expect(preview.getBoundingClientRect().width).toBe(329)
    const frame = preview.querySelector<HTMLElement>('[data-icon="scan-frame"]')!
    await expect(frame.getBoundingClientRect().width).toBe(62)
    await expect(getComputedStyle(frame).backgroundColor).toBe('rgb(28, 63, 109)')

    await userEvent.click(preview)
    await expect(args.onActivate).toHaveBeenCalledOnce()
  },
}

/** Zdroj=Obrázek */
export const Image: Story = {
  args: { source: 'image' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1812' },
  },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const card = canvas.getByRole('region', { name: 'Vyber obrázek s QR kódem' })
    await expect(Math.abs(card.getBoundingClientRect().height - 301)).toBeLessThan(1)
    await expect(canvasElement.querySelector('.community-scanner-access__badge [data-icon="qr-code"]')).toBeInTheDocument()
    const preview = canvas.getByRole('button', { name: 'Vybrat obrázek' })
    await expect(preview.getBoundingClientRect().height).toBe(128)
    preview.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onActivate).toHaveBeenCalledOnce()
  },
}
