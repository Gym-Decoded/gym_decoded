import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ShopProductCard from './ShopProductCard.vue'
import { SHOP_COLORS, SHOP_PRODUCT_IDS } from './shop'

const BLACK_800 = 'rgb(26, 26, 26)'
const NEUTRAL_900 = 'rgb(99, 105, 121)'

const meta = {
  title: 'Shop/ShopProductCard',
  component: ShopProductCard,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=302-34' },
  },
  argTypes: {
    product: { control: 'select', options: SHOP_PRODUCT_IDS },
    color: { control: 'select', options: Object.keys(SHOP_COLORS) },
  },
  args: { product: 'tricko-core', description: 'Oversize · černá', price: 649, onOpen: fn() },
  decorators: [() => ({ template: '<div style="width: 172px"><story /></div>' })],
} satisfies Meta<typeof ShopProductCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const card = canvas.getByRole('button', { name: /Tričko Core/ })
    await expect(card).toHaveAccessibleName(/^Tričko Core Oversize · černá 649\sKč$/)
    const rect = card.getBoundingClientRect()
    await expect(rect.width).toBe(172)
    await expect(rect.height).toBeCloseTo(254, 0)

    const img = canvasElement.querySelector<HTMLImageElement>('.shop-product-card__illustration')!
    await expect(img).toHaveAttribute('alt', '')
    await expect(img).toHaveAttribute('data-product', 'tricko-core')
    await expect(img.getBoundingClientRect().width).toBe(172)
    await expect(img.getBoundingClientRect().height).toBe(172)

    const name = canvas.getByText('Tričko Core')
    await expect(name.getBoundingClientRect().top - rect.top).toBe(182)
    await expect(getComputedStyle(name).color).toBe(BLACK_800)
    await expect(getComputedStyle(name).fontWeight).toBe('600')
    await expect(getComputedStyle(canvas.getByText('Oversize · černá')).color).toBe(NEUTRAL_900)
    await expect(getComputedStyle(canvas.getByText('Oversize · černá')).fontSize).toBe('12px')
    await expect(getComputedStyle(canvas.getByText('649 Kč')).color).toBe(BLACK_800)

    await userEvent.click(card)
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const OtherProduct: Story = {
  args: { product: 'mikina-pump', color: 'antracitova', description: 'Regular · antracitová', price: 1299 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Mikina Pump')).toBeVisible()
    await expect(canvas.getByText('1 299 Kč')).toBeVisible()
    const img = canvasElement.querySelector('img')!
    await expect(img).toHaveAttribute('data-product', 'mikina-pump')
    await expect(img).toHaveAttribute('data-color', 'antracitova')
  },
}

export const KeyboardOpen: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: /Tričko Core/ })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const LongDescriptionTruncates: Story = {
  args: { description: 'Oversize · černá · 100 % organická bavlna' },
  play: async ({ canvas }) => {
    const description = canvas.getByText(/organická bavlna/)
    await expect(getComputedStyle(description).textOverflow).toBe('ellipsis')
    await expect(description.scrollWidth).toBeGreaterThan(description.clientWidth)
    await expect(canvas.getByRole('button').getBoundingClientRect().width).toBe(172)
  },
}
