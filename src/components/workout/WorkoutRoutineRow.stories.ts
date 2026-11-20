import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutRoutineRow from './WorkoutRoutineRow.vue'

const meta = {
  title: 'Workout/WorkoutRoutineRow',
  component: WorkoutRoutineRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=452-1857' },
  },
  args: { name: 'Dřep', sets: 3, restSeconds: 90 },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutRoutineRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector<HTMLElement>('.workout-routine-row')!
    await expect(row.getBoundingClientRect().height).toBe(62)
    await expect(getComputedStyle(row).borderBottomColor).toBe('rgb(224, 229, 240)')
    await expect(canvas.getByText('Dřep')).toBeVisible()

    const sets = canvas.getByRole('combobox', { name: 'Série – Dřep' })
    const rest = canvas.getByRole('combobox', { name: 'Pauza – Dřep' })
    await expect(sets).toHaveValue('3')
    await expect(rest).toHaveDisplayValue('90 s')

    const setsField = sets.parentElement!
    const restField = rest.parentElement!
    await expect(getComputedStyle(setsField).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(setsField.getBoundingClientRect().width).toBe(72)
    await expect(setsField.getBoundingClientRect().height).toBe(44)
    await expect(restField.getBoundingClientRect().width).toBe(93)
    await expect(setsField.getBoundingClientRect().left - row.getBoundingClientRect().left).toBe(124)
    await expect(restField.getBoundingClientRect().left - row.getBoundingClientRect().left).toBe(202)
    const remove = canvas.getByRole('button', { name: 'Odebrat cvik Dřep' })
    await expect(remove.getBoundingClientRect().width).toBe(44)
    await expect(remove.getBoundingClientRect().height).toBe(44)
    await expect(remove.getBoundingClientRect().left - row.getBoundingClientRect().left).toBe(301)
    await expect(canvasElement.querySelectorAll('[data-icon="arrow-sm"]')).toHaveLength(2)
  },
}

export const Readonly: Story = {
  args: { readonly: true },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=339-94' },
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvasElement.querySelector('[data-icon="arrow-sm"]')).toBeNull()
    await expect(canvas.getByText(/^Série:/).parentElement).toHaveTextContent('Série: 3')
    await expect(canvas.getByText(/^Pauza:/).parentElement).toHaveTextContent('Pauza: 90 s')
    const cell = canvas.getByText(/^Série:/).parentElement!
    await expect(getComputedStyle(cell).backgroundColor).toBe('rgba(0, 0, 0, 0)')
  },
}

export const EditPrescription: Story = {
  args: { 'onUpdate:sets': fn(), 'onUpdate:restSeconds': fn() },
  render: (args) => ({
    components: { WorkoutRoutineRow },
    setup: () => ({ args, sets: ref(3), restSeconds: ref(90) }),
    template: '<WorkoutRoutineRow v-bind="args" v-model:sets="sets" v-model:rest-seconds="restSeconds" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Série – Dřep' }), '5')
    await expect(args['onUpdate:sets']).toHaveBeenLastCalledWith(5)
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Pauza – Dřep' }), '120 s')
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(120)
    await expect(canvas.getByRole('combobox', { name: 'Pauza – Dřep' })).toHaveDisplayValue('120 s')
  },
}

export const NonPresetRest: Story = {
  args: { restSeconds: 45 },
  play: async ({ canvas }) => {
    const rest = canvas.getByRole('combobox', { name: 'Pauza – Dřep' })
    await expect(rest).toHaveDisplayValue('45 s')
    await expect(rest.querySelectorAll('option')).toHaveLength(4)
  },
}
