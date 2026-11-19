import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import CommunityRequestStatus from './CommunityRequestStatus.vue'

const meta = {
  title: 'Community/CommunityRequestStatus',
  component: CommunityRequestStatus,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1822' },
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityRequestStatus>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const status = canvas.getByRole('status')
    await expect(status).toHaveTextContent('Žádost čeká na přijetí')
    const style = getComputedStyle(status)
    await expect(style.backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(style.color).toBe('rgb(28, 63, 109)')
    await expect(style.borderRadius).toBe('16px')
    await expect(style.fontSize).toBe('14px')
    await expect(status.getBoundingClientRect().height).toBe(48)
  },
}
