import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import WorkoutPlayerControls from './WorkoutPlayerControls.vue'

const meta = {
  title: 'Workout/WorkoutPlayerControls',
  component: WorkoutPlayerControls,
  tags: ['autodocs'],
  args: { paused: false, onPrevious: fn(), onToggle: fn(), onNext: fn() },
  decorators: [() => ({ template: '<div style="width: 361px; padding: 16px; background: white"><story /></div>' })],
} satisfies Meta<typeof WorkoutPlayerControls>

export default meta
type Story = StoryObj<typeof meta>

export const Running: Story = {
  play: async ({ canvas, userEvent, args }) => {
    // Each button carries a short visible label.
    await expect(canvas.getByText('Zpět')).toBeVisible()
    await expect(canvas.getByText('Pauza')).toBeVisible()
    await expect(canvas.getByText('Další')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí cvik' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Pozastavit trénink' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Další cvik' }))
    await expect(args.onPrevious).toHaveBeenCalledOnce()
    await expect(args.onToggle).toHaveBeenCalledOnce()
    await expect(args.onNext).toHaveBeenCalledOnce()
  },
}

export const PausedOnFirstExercise: Story = {
  args: { paused: true, canPrevious: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Předchozí cvik' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Pokračovat v tréninku' })).toBeEnabled()
    await expect(canvas.getByText('Pokračovat')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Další cvik' })).toBeEnabled()
  },
}

export const AllExercisesDone: Story = {
  args: { canNext: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Další cvik' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Předchozí cvik' })).toBeEnabled()
  },
}
