import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import BrandStacked from './BrandStacked.vue'
import { BRAND_COLORS, STACKED_METRICS, SYMBOL_URLS, type StackedSize } from './brand'

const SIZES = Object.keys(STACKED_METRICS).map(Number) as StackedSize[]

const darkBackground = () => ({
  template: '<div style="display: inline-flex; padding: 16px; border-radius: 16px; background: var(--brand-ink)"><story /></div>',
})

const meta = {
  title: 'Brand/BrandStacked',
  component: BrandStacked,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=278-762' },
  },
  argTypes: {
    size: { control: 'select', options: SIZES },
    color: { control: 'inline-radio', options: BRAND_COLORS },
  },
  args: { size: 96, color: 'brand' },
} satisfies Meta<typeof BrandStacked>

export default meta
type Story = StoryObj<typeof meta>

export const Brand: Story = {
  play: async ({ canvas, canvasElement }) => {
    const logo = canvas.getByRole('img', { name: 'Gym Decoded' })
    await expect(logo.getBoundingClientRect().height).toBe(96)
    const symbol = canvasElement.querySelector<HTMLImageElement>('.brand-symbol')!
    await expect(symbol.getBoundingClientRect().width).toBe(46)
    const gym = canvasElement.querySelector<HTMLElement>('.brand-wordmark__gym')!
    const decoded = canvasElement.querySelector<HTMLElement>('.brand-wordmark__decoded')!
    // Stacked: "DECODED" sits on its own line below "GYM".
    await expect(decoded.getBoundingClientRect().top).toBeGreaterThan(gym.getBoundingClientRect().top)
    await expect(getComputedStyle(gym).fontSize).toBe('17px')
    await expect(getComputedStyle(gym).color).toBe('rgb(26, 26, 26)')
    await expect(getComputedStyle(decoded).color).toBe('rgb(1, 103, 238)')
  },
}

export const Inverse: Story = {
  args: { color: 'inverse' },
  decorators: [darkBackground],
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.brand-symbol')).toHaveAttribute('src', SYMBOL_URLS.inverse)
    await expect(getComputedStyle(canvasElement.querySelector('.brand-wordmark__decoded')!).color).toBe('rgb(248, 249, 252)')
  },
}

export const Mono: Story = {
  args: { color: 'mono' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.brand-symbol')).toHaveAttribute('src', SYMBOL_URLS.mono)
    await expect(getComputedStyle(canvasElement.querySelector('.brand-wordmark__decoded')!).color).toBe('rgb(26, 26, 26)')
  },
}

export const AllSizes: Story = {
  render: () => ({
    components: { BrandStacked },
    setup: () => ({ sizes: SIZES }),
    template: `
      <div style="display: flex; align-items: flex-end; gap: 32px">
        <BrandStacked v-for="size in sizes" :key="size" :size="size" :data-size="size" />
      </div>`,
  }),
  play: async ({ canvasElement }) => {
    const logos = [...canvasElement.querySelectorAll<HTMLElement>('.brand-stacked')]
    await expect(logos).toHaveLength(SIZES.length)
    for (const logo of logos) {
      const size = Number(logo.dataset.size) as StackedSize
      await expect(logo.getBoundingClientRect().height).toBe(size)
      await expect(logo.querySelector('img')!.getBoundingClientRect().width).toBe(STACKED_METRICS[size].symbol)
    }
  },
}
