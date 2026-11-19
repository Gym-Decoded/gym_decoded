import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import ShopPriceSummary from './ShopPriceSummary.vue'

const meta = {
  title: 'Shop/ShopPriceSummary',
  component: ShopPriceSummary,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=302-60' },
  },
  args: { items: 649, shipping: 79 },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ShopPriceSummary>

export default meta
type Story = StoryObj<typeof meta>

const offset = (el: Element, from: DOMRect) => el.getBoundingClientRect().top - from.top

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const summary = canvas.getByRole('region', { name: 'Souhrn objednávky' })
    const rect = summary.getBoundingClientRect()
    await expect(rect.width).toBe(361)
    await expect(rect.height).toBeCloseTo(150, 0)
    await expect(getComputedStyle(summary).backgroundColor).toBe('rgb(248, 249, 252)')

    const title = canvas.getByRole('heading', { name: 'Souhrn objednávky' })
    await expect(getComputedStyle(title).fontSize).toBe('18px')
    await expect(offset(title, rect)).toBe(12)

    const terms = canvasElement.querySelectorAll('dt')
    const values = canvasElement.querySelectorAll('dd')
    await expect([...terms].map((term) => term.textContent?.trim())).toEqual(['Zboží', 'Doprava', 'Celkem'])
    await expect([...values].map((value) => value.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '649 Kč',
      '79 Kč',
      '728 Kč',
    ])
    await expect(getComputedStyle(terms[0]).color).toBe('rgb(99, 105, 121)')
    await expect(getComputedStyle(values[0]).color).toBe('rgb(26, 26, 26)')
    await expect(getComputedStyle(values[0]).fontWeight).toBe('600')
    await expect(rect.right - values[0].getBoundingClientRect().right).toBe(16)
    await expect(offset(terms[0], rect)).toBeCloseTo(45, 0)
    await expect(offset(terms[1], rect)).toBeCloseTo(69, 0)
    await expect(offset(terms[2], rect)).toBeCloseTo(109, 0)
    await expect(getComputedStyle(terms[2]).fontSize).toBe('18px')
    await expect(getComputedStyle(values[2]).fontSize).toBe('18px')

    const totalRow = terms[2].parentElement!
    await expect(getComputedStyle(totalRow).borderTopColor).toBe('rgb(224, 229, 240)')
    await expect(offset(totalRow, rect)).toBeCloseTo(99, 0)
  },
}

export const FreeShipping: Story = {
  args: { items: 1947, shipping: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Zdarma')).toBeVisible()
    await expect(canvas.getAllByText('1 947 Kč')).toHaveLength(2)
  },
}
