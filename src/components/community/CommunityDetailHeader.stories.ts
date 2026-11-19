import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityDetailHeader from './CommunityDetailHeader.vue'

const meta = {
  title: 'Community/CommunityDetailHeader',
  component: CommunityDetailHeader,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1758' },
  },
  argTypes: { platform: { control: 'inline-radio', options: ['mobile', 'desktop'] } },
  args: { onBack: fn() },
  decorators: [
    (_, { args }) => ({
      template: `<div style="width: ${args.platform === 'desktop' ? 608 : 361}px"><story /></div>`,
    }),
  ],
} satisfies Meta<typeof CommunityDetailHeader>

export default meta
type Story = StoryObj<typeof meta>

/** Platforma=Mobil */
export const Mobile: Story = {
  args: { platform: 'mobile' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1759' },
  },
  play: async ({ canvas, userEvent, args }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Přidat přítele' })
    await expect(getComputedStyle(heading).fontSize).toBe('24px')
    await expect(getComputedStyle(heading).color).toBe('rgb(28, 63, 109)')
    const back = canvas.getByRole('button', { name: 'Zpět' })
    await expect(heading.getBoundingClientRect().left - back.getBoundingClientRect().right).toBe(12)
    await expect(canvas.getByRole('banner').getBoundingClientRect().height).toBe(48)

    await userEvent.click(back)
    await expect(args.onBack).toHaveBeenCalledOnce()
  },
}

/** Platforma=Desktop */
export const Desktop: Story = {
  args: { platform: 'desktop' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1764' },
  },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Přidat přítele' })
    await expect(getComputedStyle(heading).fontSize).toBe('36px')
    await expect(canvas.getByRole('banner').getBoundingClientRect().width).toBe(608)
  },
}
