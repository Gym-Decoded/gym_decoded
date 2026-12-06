import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import CommunityAccountIdentity from './CommunityAccountIdentity.vue'

const meta = {
  title: 'Community/CommunityAccountIdentity',
  component: CommunityAccountIdentity,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=388-1772' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { name: 'Nela Březová', handle: '@nelabrezova' },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityAccountIdentity>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.community-account-identity')!
    await expect(getComputedStyle(root).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(root.getBoundingClientRect().height).toBe(72)

    const avatar = canvas.getByText('NB')
    await expect(avatar).toHaveAttribute('aria-hidden', 'true')
    await expect(getComputedStyle(avatar).backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(avatar.getBoundingClientRect().width).toBe(44)
    await expect(avatar.getBoundingClientRect().left - root.getBoundingClientRect().left).toBe(14)

    const name = canvas.getByText('Nela Březová')
    await expect(getComputedStyle(name).color).toBe('rgb(28, 63, 109)')
    await expect(getComputedStyle(name).fontSize).toBe('16px')
    const handle = canvas.getByText('@nelabrezova')
    await expect(getComputedStyle(handle).color).toBe('rgb(118, 129, 152)')
  },
}

export const LongName: Story = {
  args: { name: 'Bartoloměj Vojtěch Hrabě-Skalický', handle: '@bartolomej.vojtech.hrabe' },
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>('.community-account-identity')!
    await expect(root.scrollWidth).toBe(root.clientWidth)
  },
}
