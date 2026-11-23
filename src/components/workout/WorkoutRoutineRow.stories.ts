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
    const rest = canvas.getByRole('textbox', { name: 'Pauza – Dřep' })
    await expect(sets).toHaveValue('3')
    await expect(rest).toHaveValue('90')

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
    await expect(canvasElement.querySelectorAll('[data-icon="arrow-sm"]')).toHaveLength(1)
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
    const rest = canvas.getByRole('textbox', { name: 'Pauza – Dřep' })
    await userEvent.clear(rest)
    await userEvent.type(rest, '120')
    await userEvent.tab()
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(120)
    await expect(rest).toHaveValue('120')
  },
}

export const ManualRest: Story = {
  args: { 'onUpdate:restSeconds': fn() },
  render: (args) => ({
    components: { WorkoutRoutineRow },
    setup: () => ({ args, restSeconds: ref(0) }),
    template: '<WorkoutRoutineRow v-bind="args" v-model:rest-seconds="restSeconds" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const rest = canvas.getByRole('textbox', { name: 'Pauza – Dřep' })
    // Empty field = manual rest (0 s): the session starts no timer.
    await expect(rest).toHaveValue('')
    await expect(rest).toHaveAttribute('placeholder', 'vlastní')

    await userEvent.type(rest, '45')
    await userEvent.tab()
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(45)

    // Values above the database limit are clamped, nonsense is reverted.
    await userEvent.clear(rest)
    await userEvent.type(rest, '9999')
    await userEvent.tab()
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(900)
    await userEvent.clear(rest)
    await userEvent.type(rest, 'abc')
    await userEvent.tab()
    await expect(rest).toHaveValue('900')

    await userEvent.clear(rest)
    await userEvent.tab()
    await expect(args['onUpdate:restSeconds']).toHaveBeenLastCalledWith(0)
    await expect(rest).toHaveValue('')
  },
}
