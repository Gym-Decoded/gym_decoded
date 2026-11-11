import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import BrandAppIcon from './BrandAppIcon.vue'
import { APP_ICON_SIZES, BRAND_COLORS, SYMBOL_URLS } from './brand'

const meta = {
  title: 'Brand/BrandAppIcon',
  component: BrandAppIcon,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=278-853' },
  },
  argTypes: {
    size: { control: 'select', options: APP_ICON_SIZES },
    color: { control: 'inline-radio', options: BRAND_COLORS },
  },
  args: { size: 128, color: 'brand' },
} satisfies Meta<typeof BrandAppIcon>

export default meta
type Story = StoryObj<typeof meta>

export const Brand: Story = {
  play: async ({ canvas, canvasElement }) => {
    const icon = canvas.getByRole('img', { name: 'Gym Decoded' })
    await expect(icon.getBoundingClientRect().width).toBe(128)
    await expect(icon.getBoundingClientRect().height).toBe(128)
    await expect(getComputedStyle(icon).backgroundColor).toBe('rgb(1, 103, 238)')
    const symbol = canvasElement.querySelector<HTMLImageElement>('.brand-symbol')!
    await expect(symbol.getBoundingClientRect().width).toBeCloseTo(92.16, 1)
    // Symbol is centred with a 14 % inset.
    await expect(symbol.getBoundingClientRect().left - icon.getBoundingClientRect().left).toBeCloseTo(17.92, 1)
  },
}

export const Inverse: Story = {
  args: { color: 'inverse' },
  play: async ({ canvas, canvasElement }) => {
    await expect(getComputedStyle(canvas.getByRole('img', { name: 'Gym Decoded' })).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(canvasElement.querySelector('.brand-symbol')).toHaveAttribute('src', SYMBOL_URLS.inverse)
  },
}

export const Mono: Story = {
  args: { color: 'mono' },
  play: async ({ canvas, canvasElement }) => {
    await expect(getComputedStyle(canvas.getByRole('img', { name: 'Gym Decoded' })).backgroundColor).toBe('rgb(26, 26, 26)')
    await expect(canvasElement.querySelector('.brand-symbol')).toHaveAttribute('src', SYMBOL_URLS.mono)
  },
}

export const Sizes: Story = {
  render: () => ({
    components: { BrandAppIcon },
    setup: () => ({ sizes: APP_ICON_SIZES.slice(0, 3) }),
    template: `
      <div style="display: flex; align-items: flex-end; gap: 24px">
        <BrandAppIcon v-for="size in sizes" :key="size" :size="size" :data-size="size" />
      </div>`,
  }),
  play: async ({ canvasElement }) => {
    for (const icon of canvasElement.querySelectorAll<HTMLElement>('.brand-app-icon')) {
      const size = Number(icon.dataset.size)
      await expect(icon.getBoundingClientRect().width).toBe(size)
      await expect(icon.querySelector('img')!.getBoundingClientRect().width).toBeCloseTo(size * 0.72, 1)
    }
  },
}
