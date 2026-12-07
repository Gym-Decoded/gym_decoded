import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import CommunityNotificationBadge from './CommunityNotificationBadge.vue'

const meta = {
  title: 'Community/CommunityNotificationBadge',
  component: CommunityNotificationBadge,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=363-26' },
  },
  args: { count: 2 },
} satisfies Meta<typeof CommunityNotificationBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const badge = canvas.getByText('2')
    const style = getComputedStyle(badge)
    await expect(style.backgroundColor).toBe('rgb(191, 32, 46)')
    await expect(style.color).toBe('rgb(255, 255, 255)')
    await expect(style.fontSize).toBe('12px')
    await expect(style.fontWeight).toBe('600')
    const rect = badge.getBoundingClientRect()
    await expect(rect.width).toBe(20)
    await expect(rect.height).toBe(20)
  },
}

export const TwoDigits: Story = {
  args: { count: 12 },
  play: async ({ canvas }) => {
    const rect = canvas.getByText('12').getBoundingClientRect()
    await expect(rect.height).toBe(20)
    await expect(rect.width).toBeGreaterThan(20)
  },
}

export const WithScreenReaderLabel: Story = {
  args: { count: 3, label: 'nové žádosti' },
  play: async ({ canvasElement }) => {
    const badge = canvasElement.querySelector<HTMLElement>('.community-notification-badge')!
    await expect(badge).toHaveTextContent(/^3\snové žádosti$/)
    await expect(badge.querySelector('.visually-hidden')).toHaveTextContent('nové žádosti')
    await expect(badge.getBoundingClientRect().width).toBe(20)
  },
}
