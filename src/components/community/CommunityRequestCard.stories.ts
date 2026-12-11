import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityRequestCard from './CommunityRequestCard.vue'

const meta = {
  title: 'Community/CommunityRequestCard',
  component: CommunityRequestCard,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=230-508' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { name: 'Tereza Svobodová', subtitle: '@terezas • žádost před 2 hodinami', onAccept: fn(), onDecline: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityRequestCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const card = canvas.getByRole('article', { name: 'Žádost o přátelství: Tereza Svobodová' })
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(canvas.getByRole('heading', { name: 'Tereza Svobodová' })).toBeInTheDocument()
    await expect(canvas.getByText('@terezas • žádost před 2 hodinami')).toBeInTheDocument()
    const accept = canvas.getByRole('button', { name: 'Přijmout' })
    const decline = canvas.getByRole('button', { name: 'Odmítnout' })
    await expect(getComputedStyle(accept).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(decline).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(getComputedStyle(decline).color).toBe('rgb(26, 26, 26)')
    await expect(accept.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    await expect(decline.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
  },
}

export const Accept: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Přijmout' }))
    await expect(args.onAccept).toHaveBeenCalledOnce()
    await expect(args.onDecline).not.toHaveBeenCalled()
  },
}

export const Decline: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const decline = canvas.getByRole('button', { name: 'Odmítnout' })
    decline.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onDecline).toHaveBeenCalledOnce()
    await expect(args.onAccept).not.toHaveBeenCalled()
  },
}

export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvas, args }) => {
    const accept = canvas.getByRole('button', { name: 'Přijmout' })
    await expect(accept).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Odmítnout' })).toBeDisabled()
    await expect(canvas.getByRole('article')).toHaveAttribute('aria-busy', 'true')
    accept.click()
    await expect(args.onAccept).not.toHaveBeenCalled()
  },
}
