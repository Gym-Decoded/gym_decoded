import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityMySharingButton from './CommunityMySharingButton.vue'

const meta = {
  title: 'Community/CommunityMySharingButton',
  component: CommunityMySharingButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1783' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { onClick: fn() },
} satisfies Meta<typeof CommunityMySharingButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Moje sdílení' })
    const style = getComputedStyle(button)
    await expect(style.backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(style.color).toBe('rgb(28, 63, 109)')
    await expect(style.borderRadius).toBe('12px')
    const rect = button.getBoundingClientRect()
    await expect(rect.height).toBe(36)
    await expect(rect.width).toBe(112)

    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
