import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutExercise from './WorkoutExercise.vue'

const meta = {
  title: 'Workout/WorkoutExercise',
  component: WorkoutExercise,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=67-1048' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: {
    name: 'Dřep',
    prescription: '3 série · 10 opakování',
  },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof WorkoutExercise>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const card = canvasElement.querySelector<HTMLElement>('.workout-exercise')!
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(canvas.getByRole('heading', { name: 'Dřep' })).toBeInTheDocument()
    await expect(canvas.getByText('3 série · 10 opakování')).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-icon="dumbbell-inactive"]')).toBeInTheDocument()

    const rest = canvas.getByRole('button', { name: 'Pauza · 90 s' })
    await expect(getComputedStyle(rest).color).toBe('rgb(25, 74, 138)')
    await expect(canvas.queryByRole('combobox')).toBeNull()
  },
}

export const CycleRest: Story = {
  args: { 'onUpdate:restSeconds': fn() },
  render: (args) => ({
    components: { WorkoutExercise },
    setup: () => ({ args, restSeconds: ref(90) }),
    template: '<WorkoutExercise v-bind="args" v-model:rest-seconds="restSeconds" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Pauza · 90 s' }))
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(120)
    await userEvent.click(canvas.getByRole('button', { name: 'Pauza · 120 s' }))
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(60)
    await userEvent.click(canvas.getByRole('button', { name: 'Pauza · 60 s' }))
    await expect(canvas.getByRole('button', { name: 'Pauza · 90 s' })).toBeInTheDocument()
    await expect(args['onUpdate:restSeconds']).toHaveBeenCalledTimes(3)
  },
}

export const EditablePrescription: Story = {
  args: { editablePrescription: true, 'onUpdate:sets': fn(), 'onUpdate:restSeconds': fn() },
  render: (args) => ({
    components: { WorkoutExercise },
    setup: () => ({ args, sets: ref(3), restSeconds: ref(90) }),
    template: '<WorkoutExercise v-bind="args" v-model:sets="sets" v-model:rest-seconds="restSeconds" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const sets = canvas.getByRole('combobox', { name: 'Série' })
    const rest = canvas.getByRole('combobox', { name: 'Pauza' })
    await expect(sets).toHaveValue('3')
    await expect(rest).toHaveDisplayValue('90 s')
    await expect(getComputedStyle(sets.closest('label')!).backgroundColor).toBe('rgb(237, 240, 247)')

    await userEvent.selectOptions(sets, '4')
    await expect(args['onUpdate:sets']).toHaveBeenLastCalledWith(4)

    await userEvent.selectOptions(rest, '120 s')
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(120)
    await expect(canvas.getByRole('button', { name: 'Pauza · 120 s' })).toBeInTheDocument()
  },
}

export const WithoutSummaryAndRest: Story = {
  args: { showSummary: false, showRestRow: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Dřep' })).toBeInTheDocument()
    await expect(canvas.queryByText('3 série · 10 opakování')).toBeNull()
    await expect(canvas.queryByRole('button')).toBeNull()
  },
}
