import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import CommunityFriendCard from './CommunityFriendCard.vue'

const meta = {
  title: 'Community/CommunityFriendCard',
  component: CommunityFriendCard,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=230-479' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: {
    name: 'Jakub Novák',
    handle: '@jakubnovak',
    streakDays: 7,
    weightKg: 82.5,
    energyKcal: 2140,
    proteinG: 152,
    carbsG: 248,
    fatG: 60,
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityFriendCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const card = canvas.getByRole('article', { name: 'Jakub Novák' })
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(card.scrollWidth).toBe(card.clientWidth)
    await expect(canvas.getByRole('heading', { name: 'Jakub Novák' })).toBeInTheDocument()
    await expect(canvas.getByText('@jakubnovak')).toBeInTheDocument()
    await expect(canvas.getByText('JN')).toBeInTheDocument()
    await expect(canvas.getByText('7 dní')).toBeInTheDocument()

    await expect(canvas.getByText('Váha').nextElementSibling).toHaveTextContent('82,5 kg')
    await expect(canvas.getByText('Dnes snědeno').nextElementSibling).toHaveTextContent(/2\s140\skcal/)

    const value = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-stat="${id}"] dd`)!
    await expect(value('protein')).toHaveTextContent('152 g')
    await expect(getComputedStyle(value('protein').parentElement!).borderTopColor).toBe('rgb(255, 179, 62)')
    await expect(value('carbs')).toHaveTextContent('248 g')
    await expect(getComputedStyle(value('carbs').parentElement!).borderTopColor).toBe('rgb(43, 187, 176)')
    await expect(value('fat')).toHaveTextContent('60 g')
    await expect(getComputedStyle(value('fat').parentElement!).borderTopColor).toBe('rgb(109, 12, 142)')
  },
}

export const PartiallyShared: Story = {
  args: {
    name: 'Tereza Svobodová',
    handle: '@terezas',
    streakDays: 3,
    weightKg: null,
    energyKcal: 1850,
    fatG: null,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('3 dny')).toBeInTheDocument()
    await expect(canvas.queryByText('Váha')).toBeNull()
    await expect(canvas.queryByText('Tuky')).toBeNull()
    await expect(canvas.getByText('Dnes snědeno')).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-stat="protein"]')).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-stat="carbs"]')).toBeInTheDocument()
  },
}

export const SharedMedals: Story = {
  args: { achievements: [{ id: 'workout', tier: 3 }, { id: 'streak', tier: 2 }] },
  play: async ({ canvas }) => {
    const medals = canvas.getByRole('list', { name: 'Získané medaile' })
    const identity = canvas.getByRole('heading', { name: 'Jakub Novák' }).closest('header')
    await expect(identity).toContainElement(canvas.getByText('7 dní'))
    await expect(identity?.lastElementChild).toBe(medals)
    await expect(identity?.nextElementSibling).toContainElement(canvas.getByText('Váha'))
    const artwork = medals.querySelectorAll('svg')
    await expect(artwork).toHaveLength(2)
    for (const medal of artwork) {
      await expect(medal).toHaveAttribute('viewBox', '8 28 80 80')
      await expect(medal.querySelector('[id$="-ribbon"]')).toBeNull()
    }
    await expect(canvas.getByText('Síla v pohybu – Zlato')).toHaveClass('visually-hidden')
    await expect(canvas.getByText('Držím tempo – Stříbro')).toHaveClass('visually-hidden')
  },
}

export const NothingShared: Story = {
  args: { weightKg: null, energyKcal: null, proteinG: null, carbsG: null, fatG: null },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('heading', { name: 'Jakub Novák' })).toBeInTheDocument()
    await expect(canvasElement.querySelectorAll('dl')).toHaveLength(0)
  },
}
