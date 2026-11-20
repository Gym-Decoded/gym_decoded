import type { Meta, StoryObj } from '@storybook/vue3-vite'
import StatisticsExerciseRow from './StatisticsExerciseRow.vue'

const meta = {
  title: 'Statistics/StatisticsExerciseRow',
  component: StatisticsExerciseRow,
  tags: ['autodocs'],
  args: { name: 'Dřep', lastLoadKg: 20, lastReps: 10, favorite: true },
  decorators: [() => ({
    template: `
      <table style="width: 361px; table-layout: fixed; border-spacing: 0">
        <colgroup><col /><col style="width: 72px" /><col style="width: 84px" /><col style="width: 68px" /></colgroup>
        <tbody><story /></tbody>
      </table>
    `,
  })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=460-1872' },
  },
} satisfies Meta<typeof StatisticsExerciseRow>

export default meta
export const Default: StoryObj<typeof meta> = {}
