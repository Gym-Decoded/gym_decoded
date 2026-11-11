import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import BrandSymbol from './BrandSymbol.vue'
import { BRAND_COLORS, SYMBOL_SIZES, SYMBOL_URLS } from './brand'

const darkBackground = () => ({
  template: '<div style="display: inline-flex; padding: 16px; border-radius: 16px; background: var(--brand-ink)"><story /></div>',
})

const meta = {
  title: 'Brand/BrandSymbol',
  component: BrandSymbol,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=277-658' },
  },
  argTypes: {
    size: { control: 'select', options: SYMBOL_SIZES },
    color: { control: 'inline-radio', options: BRAND_COLORS },
  },
  args: { size: 64, color: 'brand' },
} satisfies Meta<typeof BrandSymbol>

export default meta
type Story = StoryObj<typeof meta>

export const Brand: Story = {
  play: async ({ canvas }) => {
    const symbol = canvas.getByRole('img', { name: 'Gym Decoded' })
    await expect(symbol).toHaveAttribute('src', SYMBOL_URLS.brand)
    await expect(symbol.getBoundingClientRect().width).toBe(64)
    await expect(symbol.getBoundingClientRect().height).toBe(64)
  },
}

export const Inverse: Story = {
  args: { color: 'inverse' },
  decorators: [darkBackground],
  play: async ({ canvas }) => {
    const symbol = canvas.getByRole('img', { name: 'Gym Decoded' })
    await expect(symbol).toHaveAttribute('src', SYMBOL_URLS.inverse)
    await expect(symbol).toHaveAttribute('data-color', 'inverse')
  },
}

export const Mono: Story = {
  args: { color: 'mono' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Gym Decoded' })).toHaveAttribute('src', SYMBOL_URLS.mono)
  },
}

export const Decorative: Story = {
  args: { label: '', size: 32 },
  play: async ({ canvasElement }) => {
    const symbol = canvasElement.querySelector('img')!
    await expect(symbol).toHaveAttribute('alt', '')
    await expect(symbol.getBoundingClientRect().width).toBe(32)
  },
}

export const AllSizes: Story = {
  render: () => ({
    components: { BrandSymbol },
    setup: () => ({ sizes: SYMBOL_SIZES, colors: BRAND_COLORS }),
    template: `
      <div style="display: grid; gap: 16px; padding: 16px; background: var(--color-neutral-200)">
        <div v-for="color in colors" :key="color" style="display: flex; align-items: center; gap: 16px">
          <BrandSymbol v-for="size in sizes" :key="size" :size="size" :color="color" :data-size="size" />
        </div>
      </div>`,
  }),
  play: async ({ canvasElement }) => {
    const symbols = [...canvasElement.querySelectorAll<HTMLImageElement>('img.brand-symbol')]
    await expect(symbols).toHaveLength(SYMBOL_SIZES.length * BRAND_COLORS.length)
    for (const symbol of symbols) {
      const size = Number(symbol.dataset.size)
      await expect(symbol.getBoundingClientRect().width).toBe(size)
      await expect(symbol.getBoundingClientRect().height).toBe(size)
    }
  },
}
