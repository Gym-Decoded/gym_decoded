import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import BrandHorizontal from './BrandHorizontal.vue'
import { BRAND_COLORS, HORIZONTAL_METRICS, SYMBOL_URLS, type HorizontalSize } from './brand'

const SIZES = Object.keys(HORIZONTAL_METRICS).map(Number) as HorizontalSize[]
const INK = 'rgb(26, 26, 26)'
const BLUE = 'rgb(1, 103, 238)'
const WHITE = 'rgb(248, 249, 252)'

const darkBackground = () => ({
  template: '<div style="display: inline-flex; padding: 16px; border-radius: 16px; background: var(--brand-ink)"><story /></div>',
})

const parts = (root: HTMLElement) => ({
  logo: root.querySelector<HTMLElement>('.brand-horizontal')!,
  symbol: root.querySelector<HTMLImageElement>('.brand-symbol')!,
  gym: root.querySelector<HTMLElement>('.brand-wordmark__gym')!,
  decoded: root.querySelector<HTMLElement>('.brand-wordmark__decoded')!,
})

const meta = {
  title: 'Brand/BrandHorizontal',
  component: BrandHorizontal,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=278-651' },
  },
  argTypes: {
    size: { control: 'select', options: SIZES },
    color: { control: 'inline-radio', options: BRAND_COLORS },
  },
  args: { size: 64, color: 'brand' },
} satisfies Meta<typeof BrandHorizontal>

export default meta
type Story = StoryObj<typeof meta>

export const Brand: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('img', { name: 'Gym Decoded' })).toBeInTheDocument()
    const { logo, symbol, gym, decoded } = parts(canvasElement)
    await expect(logo.getBoundingClientRect().height).toBe(64)
    await expect(symbol.getBoundingClientRect().width).toBe(64)
    await expect(symbol).toHaveAttribute('alt', '')
    await expect(getComputedStyle(logo).columnGap).toBe('16px')
    await expect(getComputedStyle(gym).fontSize).toBe('29px')
    await expect(getComputedStyle(gym).fontWeight).toBe('600')
    await expect(getComputedStyle(gym).color).toBe(INK)
    await expect(getComputedStyle(decoded).color).toBe(BLUE)
  },
}

export const Inverse: Story = {
  args: { color: 'inverse' },
  decorators: [darkBackground],
  play: async ({ canvasElement }) => {
    const { symbol, gym, decoded } = parts(canvasElement)
    await expect(symbol).toHaveAttribute('src', SYMBOL_URLS.inverse)
    await expect(getComputedStyle(gym).color).toBe(WHITE)
    await expect(getComputedStyle(decoded).color).toBe(WHITE)
  },
}

export const Mono: Story = {
  args: { color: 'mono' },
  play: async ({ canvasElement }) => {
    const { symbol, gym, decoded } = parts(canvasElement)
    await expect(symbol).toHaveAttribute('src', SYMBOL_URLS.mono)
    await expect(getComputedStyle(gym).color).toBe(INK)
    await expect(getComputedStyle(decoded).color).toBe(INK)
  },
}

export const AllSizes: Story = {
  render: () => ({
    components: { BrandHorizontal },
    setup: () => ({ sizes: SIZES }),
    template: `
      <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 24px">
        <BrandHorizontal v-for="size in sizes" :key="size" :size="size" :data-size="size" />
      </div>`,
  }),
  play: async ({ canvasElement }) => {
    const logos = [...canvasElement.querySelectorAll<HTMLElement>('.brand-horizontal')]
    await expect(logos).toHaveLength(SIZES.length)
    for (const logo of logos) {
      const size = Number(logo.dataset.size) as HorizontalSize
      const metrics = HORIZONTAL_METRICS[size]
      await expect(logo.getBoundingClientRect().height).toBe(size)
      await expect(logo.querySelector('img')!.getBoundingClientRect().width).toBe(metrics.symbol)
      await expect(getComputedStyle(logo.querySelector('.brand-wordmark')!).fontSize).toBe(`${metrics.fontSize}px`)
    }
  },
}
