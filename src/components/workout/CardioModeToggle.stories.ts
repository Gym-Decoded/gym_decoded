import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect } from 'storybook/test'
import CardioModeToggle from './CardioModeToggle.vue'
import type { CardioMode } from './cardio'

const meta = {
  title: 'Workout/CardioModeToggle',
  component: CardioModeToggle,
  tags: ['autodocs'],
  args: { label: 'Měření – Běžecký pás', modelValue: 'stopwatch' },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CardioModeToggle>

export default meta
type Story = StoryObj<typeof meta>

export const Toggle: Story = {
  render: (args) => ({
    components: { CardioModeToggle },
    setup: () => ({ args, mode: ref<CardioMode>('stopwatch') }),
    template: `
      <CardioModeToggle :label="args.label" v-model="mode" />
      <output data-testid="mode">{{ mode }}</output>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('radiogroup', { name: 'Měření – Běžecký pás' })).toBeVisible()
    await expect(canvas.getByRole('radio', { name: 'Stopky' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(canvas.getByRole('radio', { name: 'Časovač' }))
    await expect(canvas.getByTestId('mode')).toHaveTextContent('timer')
    await expect(canvas.getByRole('radio', { name: 'Časovač' })).toHaveAttribute('aria-checked', 'true')
    await expect(canvas.getByRole('radio', { name: 'Stopky' })).toHaveAttribute('aria-checked', 'false')
  },
}
