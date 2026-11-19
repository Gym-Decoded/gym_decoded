import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ShopBackButton from './ShopBackButton.vue'

const meta = {
  title: 'Shop/ShopBackButton',
  component: ShopBackButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=383-7927' },
  },
  args: { onClick: fn() },
} satisfies Meta<typeof ShopBackButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Zpět' })
    const rect = button.getBoundingClientRect()
    await expect([rect.width, rect.height]).toEqual([44, 44])
    await expect(getComputedStyle(button).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(button).color).toBe('rgb(26, 26, 26)')

    const icon = button.querySelector<HTMLElement>('[data-icon="chevron-left-20"]')!
    await expect(icon).toHaveAttribute('aria-hidden', 'true')
    const iconRect = icon.getBoundingClientRect()
    await expect([iconRect.left - rect.left, iconRect.top - rect.top, iconRect.width, iconRect.height]).toEqual([
      12, 12, 20, 20,
    ])

    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const CustomLabel: Story = {
  args: { label: 'Zpět do košíku' },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Zpět do košíku' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
