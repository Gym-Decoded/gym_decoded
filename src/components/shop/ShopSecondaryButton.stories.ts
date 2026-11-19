import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ShopSecondaryButton from './ShopSecondaryButton.vue'

const meta = {
  title: 'Shop/ShopSecondaryButton',
  component: ShopSecondaryButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=378-12917' },
  },
  args: { label: 'Pokračovat', onClick: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ShopSecondaryButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat' })
    const rect = button.getBoundingClientRect()
    await expect([rect.width, rect.height]).toEqual([361, 48])
    const style = getComputedStyle(button)
    await expect(style.backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(style.borderTopColor).toBe('rgb(237, 240, 247)')
    await expect(style.borderTopWidth).toBe('1px')
    await expect(style.borderRadius).toBe('8px')
    await expect(style.color).toBe('rgb(20, 84, 169)')
    await expect(style.fontSize).toBe('16px')
    await expect(style.fontWeight).toBe('600')
    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Keyboard: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Pokračovat' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole('button', { name: 'Pokračovat' })
    await expect(button).toBeDisabled()
    button.click()
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}
