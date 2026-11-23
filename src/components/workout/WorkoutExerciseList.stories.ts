import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, within } from 'storybook/test'
import WorkoutExerciseList from './WorkoutExerciseList.vue'
import { SAMPLE_EXERCISES, type WorkoutExerciseItem } from './workout'

const figmaUrl = (nodeId: string) =>
  `https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=${nodeId}`

const meta = {
  title: 'Workout/WorkoutExerciseList',
  component: WorkoutExerciseList,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: figmaUrl('343-67') },
  },
  globals: { backgrounds: { value: 'surface' } },
  argTypes: {
    mode: { control: 'inline-radio', options: ['routine', 'selection', 'overview'] },
  },
  args: { 'onUpdate:exercises': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutExerciseList>

export default meta
type Story = StoryObj<typeof meta>

const clone = () => SAMPLE_EXERCISES.map((exercise) => ({ ...exercise }))

export const Sestava: Story = {
  name: 'Režim=Sestava',
  args: { mode: 'routine' },
  parameters: { design: { type: 'figma', url: figmaUrl('343-68') } },
  play: async ({ canvas, canvasElement }) => {
    const list = canvas.getByRole('region', { name: 'Seznam cviků' })
    await expect(getComputedStyle(list).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(list.getBoundingClientRect().height).toBe(290)

    const header = canvasElement.querySelector<HTMLElement>('.workout-exercise-list__header')!
    await expect(header).toHaveAttribute('aria-hidden', 'true')
    await expect(header.getBoundingClientRect().height).toBe(42)
    await expect(getComputedStyle(header).color).toBe('rgb(25, 74, 138)')
    await expect(getComputedStyle(header).borderBottomColor).toBe('rgb(200, 207, 223)')
    const left = list.getBoundingClientRect().left
    // Header columns share the row cell offsets plus 8 px padding.
    const sets = within(header).getByText('Série')
    await expect(sets.getBoundingClientRect().left - left).toBe(124)
    await expect(getComputedStyle(sets).paddingLeft).toBe('8px')
    await expect(within(header).getByText('Pauza').getBoundingClientRect().left - left).toBe(202)

    await expect(canvas.getAllByRole('listitem')).toHaveLength(4)
    for (const name of ['Dřep', 'Kliky', 'Přítahy', 'Výpony lýtek']) {
      await expect(canvas.getByRole('combobox', { name: `Série – ${name}` })).toHaveValue('3')
      await expect(canvas.getByRole('textbox', { name: `Pauza – ${name}` })).toHaveValue('90')
      await expect(canvas.getByRole('button', { name: `Odebrat cvik ${name}` })).toBeVisible()
    }
  },
}

export const Vyber: Story = {
  name: 'Režim=Výběr',
  args: { mode: 'selection' },
  parameters: { design: { type: 'figma', url: figmaUrl('343-118') } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('region', { name: 'Seznam cviků' }).getBoundingClientRect().height).toBe(256)
    await expect(canvasElement.querySelector('.workout-exercise-list__header')).toBeNull()
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await expect(canvas.getByText('Hrudník · vlastní váha')).toBeVisible()
    await expect(canvas.getByText('Vlastní cvik · lýtka')).toBeVisible()
    for (const name of ['Dřep', 'Kliky', 'Přítahy', 'Výpony lýtek']) {
      await expect(canvas.getByRole('button', { name: `Vybrat cvik ${name}` })).toHaveAttribute('aria-pressed', 'true')
    }
  },
}

export const Prehled: Story = {
  name: 'Režim=Přehled',
  args: { mode: 'overview' },
  parameters: { design: { type: 'figma', url: figmaUrl('347-236') } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('region', { name: 'Seznam cviků' }).getBoundingClientRect().height).toBe(290)
    await expect(canvasElement.querySelector('.workout-exercise-list__header')).toBeInTheDocument()
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await expect(canvas.queryByRole('button')).toBeNull()
    const rows = canvas.getAllByRole('listitem')
    await expect(rows).toHaveLength(4)
    await expect(rows[3]).toHaveTextContent('Výpony lýtek')
    await expect(rows[3]).toHaveTextContent('Série: 3')
    await expect(rows[3]).toHaveTextContent('Pauza: 90 s')
  },
}

export const EditRoutine: Story = {
  args: { mode: 'routine' },
  parameters: { design: { type: 'figma', url: figmaUrl('69-1214') } },
  render: (args) => ({
    components: { WorkoutExerciseList },
    setup: () => ({ args, exercises: ref<WorkoutExerciseItem[]>(clone()) }),
    template: `
      <WorkoutExerciseList v-bind="args" v-model:exercises="exercises" />
      <output data-testid="model">{{ exercises.map((e) => e.sets + '/' + e.restSeconds).join(',') }}</output>
    `,
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Série – Kliky' }), '4')
    await expect(args['onUpdate:exercises']).toHaveBeenLastCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: 'push-up', sets: 4, restSeconds: 90 })]),
    )
    const rest = canvas.getByRole('textbox', { name: 'Pauza – Dřep' })
    await userEvent.clear(rest)
    await userEvent.type(rest, '60')
    await userEvent.tab()
    await expect(canvas.getByTestId('model')).toHaveTextContent('3/60,4/90,3/90,3/90')

    const remove = canvas.getByRole('button', { name: 'Odebrat cvik Kliky' })
    remove.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.queryByText('Kliky')).toBeNull()
    await expect(canvas.getByTestId('model')).toHaveTextContent(/^3\/60,3\/90,3\/90$/)
    await expect(canvas.getByRole('button', { name: 'Odebrat cvik Přítahy' })).toHaveFocus()

    for (const name of ['Dřep', 'Přítahy', 'Výpony lýtek']) {
      await userEvent.click(canvas.getByRole('button', { name: `Odebrat cvik ${name}` }))
    }
    await expect(args['onUpdate:exercises']).toHaveBeenLastCalledWith([])
    await expect(canvas.getByText('Zatím žádné cviky')).toHaveFocus()
  },
}

export const CardioSlot: Story = {
  args: {
    mode: 'overview',
    exercises: [
      { id: 'squat', name: 'Dřep', sets: 3, restSeconds: 90 },
      { id: 'treadmill', name: 'Běžecký pás', sets: 1, restSeconds: 0, kind: 'cardio' },
      { id: 'push-up', name: 'Kliky', sets: 3, restSeconds: 90 },
    ],
  },
  render: (args) => ({
    components: { WorkoutExerciseList },
    setup: () => ({ args }),
    template: `
      <WorkoutExerciseList v-bind="args">
        <template #cardio="{ exercise, index }"><p data-testid="cardio">{{ index }}: {{ exercise.name }}</p></template>
      </WorkoutExerciseList>
    `,
  }),
  play: async ({ canvas }) => {
    // Cardio keeps its place in the routine and is rendered by the slot instead of the sets/rest row.
    const rows = canvas.getAllByRole('listitem')
    await expect(rows).toHaveLength(3)
    await expect(within(rows[1]!).getByTestId('cardio')).toHaveTextContent('1: Běžecký pás')
    await expect(rows[1]).not.toHaveTextContent('Série')
    await expect(rows[2]).toHaveTextContent('Kliky')
  },
}

export const ToggleSelection: Story = {
  args: { mode: 'selection' },
  render: (args) => ({
    components: { WorkoutExerciseList },
    setup: () => ({ args, exercises: ref<WorkoutExerciseItem[]>(clone()) }),
    template: `
      <WorkoutExerciseList v-bind="args" v-model:exercises="exercises" />
      <output data-testid="model">{{ exercises.filter((e) => e.selected).map((e) => e.id).join(',') }}</output>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    const pullUp = canvas.getByRole('button', { name: 'Vybrat cvik Přítahy' })
    await userEvent.click(pullUp)
    await expect(pullUp).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.getByTestId('model')).toHaveTextContent('squat,push-up,calf-raise')
    await userEvent.click(pullUp)
    await expect(canvas.getByTestId('model')).toHaveTextContent('squat,push-up,pull-up,calf-raise')
  },
}
