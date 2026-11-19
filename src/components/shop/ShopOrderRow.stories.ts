import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import ShopOrderRow from './ShopOrderRow.vue'

const meta = {
  title: 'Shop/ShopOrderRow',
  component: ShopOrderRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=371-4980' },
  },
  args: { title: 'Tričko Core', detail: 'Černá · M · 1 ks', value: '649 Kč' },
  decorators: [() => ({ template: '<div style="width: 420px"><story /></div>' })],
} satisfies Meta<typeof ShopOrderRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector<HTMLElement>('.shop-order-row')!
    const rect = row.getBoundingClientRect()
    await expect(rect.width).toBe(420)
    await expect(rect.height).toBeCloseTo(58, 0)
    await expect(getComputedStyle(row).backgroundColor).toBe('rgb(248, 249, 252)')

    const title = canvas.getByText('Tričko Core')
    await expect(title.getBoundingClientRect().left - rect.left).toBe(14)
    await expect(title.getBoundingClientRect().top - rect.top).toBe(12)
    await expect(getComputedStyle(title).color).toBe('rgb(0, 0, 0)')
    const detail = canvas.getByText('Černá · M · 1 ks')
    await expect(getComputedStyle(detail).color).toBe('rgb(99, 105, 121)')
    await expect(detail.getBoundingClientRect().top - title.getBoundingClientRect().bottom).toBeCloseTo(3, 0)

    const value = canvas.getByText('649 Kč')
    await expect(rect.right - value.getBoundingClientRect().right).toBe(14)
    await expect(getComputedStyle(value).fontWeight).toBe('600')
  },
}

export const LongTitle: Story = {
  args: { title: 'Mikina Pump s kapucí a klokaní kapsou, limitovaná edice', value: '1 299 Kč' },
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector<HTMLElement>('.shop-order-row')!
    await expect(row.getBoundingClientRect().width).toBe(420)
    const value = canvas.getByText('1 299 Kč')
    await expect(row.getBoundingClientRect().right - value.getBoundingClientRect().right).toBe(14)
    await expect(value.getBoundingClientRect().height).toBeCloseTo(16.8, 0)
  },
}
