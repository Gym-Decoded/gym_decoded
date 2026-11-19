import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ShopCollectionHeader from './ShopCollectionHeader.vue'

const meta = {
  title: 'Shop/ShopCollectionHeader',
  component: ShopCollectionHeader,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=309-189' },
  },
  args: { title: 'Trička', description: 'Volné střihy, pevná bavlna', onShowAll: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ShopCollectionHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const header = canvasElement.querySelector('header')!
    const rect = header.getBoundingClientRect()
    await expect(rect.width).toBe(361)

    const title = canvas.getByRole('heading', { name: 'Trička' })
    await expect(getComputedStyle(title).fontSize).toBe('24px')
    await expect(getComputedStyle(title).fontWeight).toBe('600')
    await expect(getComputedStyle(title).color).toBe('rgb(26, 26, 26)')
    const description = canvas.getByText('Volné střihy, pevná bavlna')
    await expect(getComputedStyle(description).color).toBe('rgb(99, 105, 121)')
    await expect(description.getBoundingClientRect().top - rect.top).toBeCloseTo(29, 0)

    const action = canvas.getByRole('button', { name: 'Zobrazit vše: Trička' })
    await expect(action).toHaveTextContent('Zobrazit vše')
    const actionRect = action.getBoundingClientRect()
    await expect(actionRect.height).toBe(44)
    await expect(actionRect.top).toBe(rect.top)
    await expect(actionRect.right).toBe(rect.right)
    await expect(getComputedStyle(action).color).toBe('rgb(26, 26, 26)')

    await userEvent.click(action)
    await expect(args.onShowAll).toHaveBeenCalledOnce()
  },
}

export const AsLink: Story = {
  args: { title: 'Mikiny', description: 'Teplé vrstvy na trénink', href: '#mikiny' },
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Zobrazit vše: Mikiny' })
    await expect(link).toHaveAttribute('href', '#mikiny')
    await expect(getComputedStyle(link).textDecorationLine).toBe('none')
  },
}

export const KeyboardShowAll: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Zobrazit vše: Trička' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onShowAll).toHaveBeenCalledOnce()
  },
}
