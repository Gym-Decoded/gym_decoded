import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityBackButton from './CommunityBackButton.vue'

const meta = {
  title: 'Community/CommunityBackButton',
  component: CommunityBackButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1752' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { onClick: fn() },
} satisfies Meta<typeof CommunityBackButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Zpět' })
    const style = getComputedStyle(button)
    await expect(style.backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(style.borderRadius).toBe('16px')
    const rect = button.getBoundingClientRect()
    await expect(rect.width).toBe(44)
    await expect(rect.height).toBe(44)
    const icon = button.querySelector<HTMLElement>('[data-icon="chevron-left-20"]')!
    await expect(icon.getBoundingClientRect().width).toBe(20)
    await expect(getComputedStyle(icon).backgroundColor).toBe('rgb(26, 26, 26)')

    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalledTimes(2)
  },
}
