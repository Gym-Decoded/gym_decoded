import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import StatisticsExerciseCard from './StatisticsExerciseCard.vue'

const meta = {
  title: 'Statistics/StatisticsExerciseCard',
  component: StatisticsExerciseCard,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=110-386' },
  },
  args: { name: 'Dřep', lastLoadKg: 20, onOpen: fn(), 'onUpdate:favorite': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof StatisticsExerciseCard>

export default meta
type Story = StoryObj<typeof meta>

export const Favorite: Story = {
  args: { favorite: true },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByText('Dřep')).toBeInTheDocument()
    await expect(canvas.getByText('Poslední zátěž · 20 kg')).toBeInTheDocument()
    const card = canvasElement.querySelector('.statistics-exercise-card') as HTMLElement
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(card).borderRadius).toBe('16px')

    const star = canvas.getByRole('button', { name: 'Oblíbený cvik Dřep' })
    await expect(star).toHaveAttribute('aria-pressed', 'true')
    await expect(star.querySelector('[data-icon="star"]')).toBeInTheDocument()
    await expect(getComputedStyle(star).color).toBe('rgb(255, 179, 62)')

    await userEvent.click(canvas.getByRole('button', { name: /Dřep.*Poslední zátěž/ }))
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const NotFavorite: Story = {
  args: { name: 'Bicepsový zdvih', lastLoadKg: 12.5, favorite: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Poslední zátěž · 12,5 kg')).toBeInTheDocument()
    const star = canvas.getByRole('button', { name: 'Oblíbený cvik Bicepsový zdvih' })
    await expect(star).toHaveAttribute('aria-pressed', 'false')
    await expect(star.querySelector('[data-icon="star-inactive"]')).toBeInTheDocument()
    await expect(getComputedStyle(star).color).toBe('rgb(118, 129, 152)')
  },
}

export const WithoutLoad: Story = {
  args: { name: 'Kliky', lastLoadKg: null, favorite: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Kliky')).toBeInTheDocument()
    await expect(canvas.getByText('Poslední zátěž · —')).toBeInTheDocument()
  },
}

export const ToggleFavorite: Story = {
  args: { favorite: true },
  render: (args) => ({
    components: { StatisticsExerciseCard },
    setup() {
      const favorite = ref(args.favorite)
      return { args, favorite }
    },
    template: '<StatisticsExerciseCard v-bind="args" v-model:favorite="favorite" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const star = canvas.getByRole('button', { name: 'Oblíbený cvik Dřep' })
    await userEvent.click(star)
    await expect(args['onUpdate:favorite']).toHaveBeenLastCalledWith(false)
    await expect(star).toHaveAttribute('aria-pressed', 'false')
    await expect(star.querySelector('[data-icon="star-inactive"]')).toBeInTheDocument()

    star.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args['onUpdate:favorite']).toHaveBeenLastCalledWith(true)
    await expect(star).toHaveAttribute('aria-pressed', 'true')
    await expect(args.onOpen).not.toHaveBeenCalled()
  },
}
