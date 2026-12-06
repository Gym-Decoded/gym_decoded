import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityRequestOption from './CommunityRequestOption.vue'

const meta = {
  title: 'Community/CommunityRequestOption',
  component: CommunityRequestOption,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=361-4' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { label: 'Přijaté', count: 2, onSelect: fn() },
  decorators: [
    () => ({
      template: '<ul role="listbox" aria-label="Typ žádostí" style="width: 361px; margin: 0; padding: 0"><story /></ul>',
    }),
  ],
} satisfies Meta<typeof CommunityRequestOption>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const option = canvas.getByRole('option', { name: /Přijaté/ })
    await expect(option).toHaveAttribute('aria-selected', 'false')
    await expect(getComputedStyle(option).backgroundColor).toBe('rgb(255, 255, 255)')
    const rect = option.getBoundingClientRect()
    await expect(rect.height).toBe(44)
    await expect(rect.width).toBe(361)

    const label = canvas.getByText('Přijaté')
    await expect(getComputedStyle(label).color).toBe('rgb(26, 26, 26)')
    await expect(label.getBoundingClientRect().left - rect.left).toBe(16)

    const badge = canvas.getByText('2')
    await expect(getComputedStyle(badge).backgroundColor).toBe('rgb(191, 32, 46)')
    await expect(rect.right - badge.getBoundingClientRect().right).toBe(16)
  },
}

export const Selected: Story = {
  args: { label: 'Odeslané', count: 1, selected: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('option', { name: /Odeslané/ })).toHaveAttribute('aria-selected', 'true')
    await expect(canvas.getByText('1')).toBeInTheDocument()
  },
}

export const WithoutRequests: Story = {
  args: { count: 0 },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.community-notification-badge')).toBeNull()
  },
}

export const Select: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const option = canvas.getByRole('option')
    await userEvent.click(option)
    await expect(args.onSelect).toHaveBeenCalledOnce()
    option.focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    await expect(args.onSelect).toHaveBeenCalledTimes(3)
  },
}
