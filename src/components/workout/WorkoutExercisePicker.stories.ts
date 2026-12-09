import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutExercisePicker from './WorkoutExercisePicker.vue'

const EXERCISES = [
  { id: 'squat', name: 'Dřep', description: 'Nohy · vlastní váha', muscleGroup: 'legs' },
  { id: 'push-up', name: 'Kliky', description: 'Hrudník · vlastní váha', muscleGroup: 'chest' },
  { id: 'pull-up', name: 'Přítahy', description: 'Záda · hrazda', muscleGroup: 'back' },
  { id: 'calf-raise', name: 'Výpony lýtek', description: 'Vlastní cvik · lýtka', muscleGroup: 'calves' },
]

const meta = {
  title: 'Workout/WorkoutExercisePicker',
  component: WorkoutExercisePicker,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=343-118' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { label: 'Dostupné cviky', exercises: EXERCISES, selectedIds: new Set(EXERCISES.map((e) => e.id)), onToggle: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutExercisePicker>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Dostupné cviky' }).getBoundingClientRect().height).toBe(256)
    await expect(canvas.getByText('Hrudník · vlastní váha')).toBeVisible()
    await expect(canvas.getByText('Vlastní cvik · lýtka')).toBeVisible()
    for (const { name } of EXERCISES) {
      await expect(canvas.getByRole('button', { name: `Vybrat cvik ${name}` })).toHaveAttribute('aria-pressed', 'true')
    }
  },
}

export const Toggle: Story = {
  render: (args) => ({
    components: { WorkoutExercisePicker },
    setup() {
      const selected = ref(new Set(args.selectedIds))
      const toggle = (id: string, on: boolean) => {
        const next = new Set(selected.value)
        if (on) next.add(id)
        else next.delete(id)
        selected.value = next
        args.onToggle?.(id, on)
      }
      return { args, selected, toggle }
    },
    template: `
      <WorkoutExercisePicker :label="args.label" :exercises="args.exercises" :selected-ids="selected" @toggle="toggle" />
      <output data-testid="model">{{ [...selected].join(',') }}</output>
    `,
  }),
  play: async ({ canvas, userEvent, args }) => {
    const pullUp = canvas.getByRole('button', { name: 'Vybrat cvik Přítahy' })
    await userEvent.click(pullUp)
    await expect(args.onToggle).toHaveBeenCalledWith('pull-up', false)
    await expect(pullUp).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.getByTestId('model')).toHaveTextContent('squat,push-up,calf-raise')
    await userEvent.click(pullUp)
    await expect(args.onToggle).toHaveBeenLastCalledWith('pull-up', true)
    await expect(canvas.getByTestId('model')).toHaveTextContent('squat,push-up,calf-raise,pull-up')
  },
}
