import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityAddButton from './CommunityAddButton.vue'

const meta = {
  title: 'Community/CommunityAddButton',
  component: CommunityAddButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=388-1763' },
  },
  args: { onClick: fn() },
} satisfies Meta<typeof CommunityAddButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Přidat' })
    const style = getComputedStyle(button)
    await expect(style.backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(style.color).toBe('rgb(255, 255, 255)')
    await expect(style.borderRadius).toBe('16px')
    const rect = button.getBoundingClientRect()
    await expect(rect.height).toBe(36)
    await expect(rect.width).toBe(88)
    const icon = button.querySelector<HTMLElement>('[data-icon="plus-16"]')!
    await expect(icon.getBoundingClientRect().width).toBe(16)

    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

/** Longer label (the desktop overview header additionally widens it to 144px). */
export const AddFriend: Story = {
  args: { label: 'Přidat přítele' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Přidat přítele' })
    await expect(button.scrollWidth).toBe(button.clientWidth)
    await expect(button.getBoundingClientRect().height).toBe(36)
  },
}
