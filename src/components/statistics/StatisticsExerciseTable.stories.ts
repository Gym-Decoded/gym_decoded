import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import StatisticsExerciseTable from './StatisticsExerciseTable.vue'
import StatisticsTabs from './StatisticsTabs.vue'
import type { ExerciseStatistics } from './statistics'

const exercises: ExerciseStatistics[] = [
  { id: 'squat', name: 'Dřep', lastLoadKg: 20, lastReps: 10, favorite: true },
  { id: 'push-up', name: 'Kliky', lastLoadKg: 0, lastReps: 15 },
  { id: 'row', name: 'Přítahy', lastLoadKg: 35, lastReps: 8 },
]

const meta = {
  title: 'Statistics/StatisticsExerciseTable',
  component: StatisticsExerciseTable,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=111-1334' },
  },
  args: { exercises, onOpen: fn() },
  decorators: [() => ({ template: '<div style="max-width: 361px"><story /></div>' })],
} satisfies Meta<typeof StatisticsExerciseTable>

export default meta
type Story = StoryObj<typeof meta>

/** Element a real pointer would hit at the centre of `el`, so stretched hit areas are exercised. */
function hitTarget(el: HTMLElement): Element {
  const { x, y, width, height } = el.getBoundingClientRect()
  return document.elementFromPoint(x + width / 2, y + height / 2)!
}

export const LastPerformance: Story = {
  render: (args) => ({
    components: { StatisticsExerciseTable, StatisticsTabs },
    setup: () => ({ args, exercises: ref(args.exercises) }),
    template: `
      <div style="display: grid; gap: 16px; background: var(--color-neutral-200)">
        <StatisticsTabs model-value="exercises" />
        <StatisticsExerciseTable v-bind="args" v-model:exercises="exercises" />
      </div>
    `,
  }),
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('table', { name: 'Poslední výkon' })).toBeVisible()
    await expect(canvas.getByRole('columnheader', { name: 'Opakování' })).toBeVisible()
    await expect(canvas.getByRole('cell', { name: '0 kg' })).toBeVisible()
    await expect(canvas.getByRole('cell', { name: '15' })).toBeVisible()
    await userEvent.click(hitTarget(canvas.getByRole('cell', { name: '35 kg' })))
    await expect(args.onOpen).toHaveBeenCalledWith(exercises[2])

    const favorite = canvas.getByRole('button', { name: 'Oblíbený cvik Přítahy' })
    await expect(favorite.contains(hitTarget(favorite))).toBe(true)
    await userEvent.click(favorite)
    await expect(favorite).toHaveAttribute('aria-pressed', 'true')
    await expect(favorite).toHaveFocus()
    await expect(canvas.getAllByRole('rowheader').map((row) => row.textContent?.trim())).toEqual(['Dřep', 'Přítahy', 'Kliky'])
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const WithoutRecords: Story = {
  args: { exercises: [{ id: 'curl', name: 'Bicepsový zdvih' }] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('cell', { name: '—' })).toHaveLength(2)
  },
}
