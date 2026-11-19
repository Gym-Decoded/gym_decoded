import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityOverviewHeader from './CommunityOverviewHeader.vue'

const meta = {
  title: 'Community/CommunityOverviewHeader',
  component: CommunityOverviewHeader,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1785' },
  },
  globals: { backgrounds: { value: 'surface' } },
  argTypes: { platform: { control: 'inline-radio', options: ['mobile', 'desktop'] } },
  args: { onAdd: fn(), onSharing: fn() },
  decorators: [
    (_, { args }) => ({
      template: `<div style="width: ${args.platform === 'desktop' ? 1104 : 361}px"><story /></div>`,
    }),
  ],
} satisfies Meta<typeof CommunityOverviewHeader>

export default meta
type Story = StoryObj<typeof meta>

/** Platforma=Mobil */
export const Mobile: Story = {
  args: { platform: 'mobile' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1786' },
  },
  play: async ({ canvas, userEvent, args }) => {
    const header = canvas.getByRole('banner')
    await expect(header.getBoundingClientRect().height).toBe(40)
    const heading = canvas.getByRole('heading', { level: 1, name: 'Community' })
    await expect(getComputedStyle(heading).fontSize).toBe('24px')
    await expect(getComputedStyle(heading).color).toBe('rgb(28, 63, 109)')
    await expect(heading.scrollWidth).toBe(heading.clientWidth)

    const add = canvas.getByRole('button', { name: 'Přidat' })
    const sharing = canvas.getByRole('button', { name: 'Moje sdílení' })
    await expect(add.getBoundingClientRect().width).toBe(88)
    await expect(sharing.getBoundingClientRect().width).toBe(112)
    await expect(sharing.getBoundingClientRect().left - add.getBoundingClientRect().right).toBe(7)
    await expect(header.getBoundingClientRect().right - sharing.getBoundingClientRect().right).toBe(0)

    await userEvent.click(add)
    await expect(args.onAdd).toHaveBeenCalledOnce()
    await userEvent.click(sharing)
    await expect(args.onSharing).toHaveBeenCalledOnce()
  },
}

/** Platforma=Desktop */
export const Desktop: Story = {
  args: { platform: 'desktop' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1795' },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('banner').getBoundingClientRect().height).toBe(44)
    await expect(getComputedStyle(canvas.getByRole('heading', { level: 1 })).fontSize).toBe('36px')
    const add = canvas.getByRole('button', { name: 'Přidat přítele' })
    const sharing = canvas.getByRole('button', { name: 'Moje sdílení' })
    await expect(add.getBoundingClientRect().width).toBe(144)
    await expect(sharing.getBoundingClientRect().left - add.getBoundingClientRect().right).toBe(12)
  },
}
