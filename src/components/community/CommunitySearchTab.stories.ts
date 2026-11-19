import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunitySearchTab from './CommunitySearchTab.vue'

const meta = {
  title: 'Community/CommunitySearchTab',
  component: CommunitySearchTab,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=388-1778' },
  },
  globals: { backgrounds: { value: 'surface' } },
  argTypes: { size: { control: 'inline-radio', options: ['md', 'sm'] } },
  args: { onClick: fn() },
  decorators: [() => ({ template: '<div role="tablist" aria-label="Ukázka" style="display: flex; width: 170px"><story /></div>' })],
} satisfies Meta<typeof CommunitySearchTab>

export default meta
type Story = StoryObj<typeof meta>

/** Community / Záložka hledání */
export const Inactive: Story = {
  args: { label: 'QR kód' },
  play: async ({ canvas, userEvent, args }) => {
    const tab = canvas.getByRole('tab', { name: 'QR kód' })
    await expect(tab).toHaveAttribute('aria-selected', 'false')
    await expect(tab).toHaveAttribute('tabindex', '-1')
    const style = getComputedStyle(tab)
    await expect(style.backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(style.color).toBe('rgb(28, 63, 109)')
    await expect(style.borderRadius).toBe('16px')
    await expect(style.fontSize).toBe('14px')
    const rect = tab.getBoundingClientRect()
    await expect(rect.width).toBe(170)
    await expect(rect.height).toBe(38)
    await userEvent.click(tab)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

/** Community / Aktivní záložka hledání */
export const Active: Story = {
  args: { label: 'Vyhledat', active: true },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=388-1780' },
  },
  play: async ({ canvas }) => {
    const tab = canvas.getByRole('tab', { name: 'Vyhledat' })
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    await expect(tab).toHaveAttribute('tabindex', '0')
    await expect(getComputedStyle(tab).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(tab).color).toBe('rgb(255, 255, 255)')
  },
}

/** The 36px variant used by CommunityOverviewTabs and CommunityRequestTabs. */
export const Small: Story = {
  args: { label: 'Přátelé', active: true, size: 'sm' },
  play: async ({ canvas }) => {
    const tab = canvas.getByRole('tab', { name: 'Přátelé' })
    await expect(tab.getBoundingClientRect().height).toBe(36)
    await expect(getComputedStyle(tab).borderRadius).toBe('12px')
  },
}
