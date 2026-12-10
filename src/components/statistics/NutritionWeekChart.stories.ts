import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect } from 'storybook/test'
import NutritionWeekChart from './NutritionWeekChart.vue'
import type { NutritionStatsDay } from './statistics'

const day: NutritionStatsDay = {
  day: '2026-12-04',
  energy_kcal: 2000,
  protein_g: 130,
  carbs_g: 240,
  fat_g: 58,
  target_kcal: 2200,
  target_protein_g: 140,
  target_carbs_g: 250,
  target_fat_g: 71,
  water_ml: 1800,
  target_water_ml: 2300,
  breakfast_kcal: 400,
  lunch_kcal: 750,
  dinner_kcal: 600,
  snack_kcal: 250,
  entries: 5,
  incomplete_entries: 0,
}

const meta = {
  title: 'Statistics/NutritionWeekChart',
  component: NutritionWeekChart,
  args: { days: [day], selectedDay: null },
} satisfies Meta<typeof NutritionWeekChart>

export default meta
type Story = StoryObj<typeof meta>

export const SelectDay: Story = {
  render: (args) => ({
    components: { NutritionWeekChart },
    setup() {
      return { args, selectedDay: ref(args.selectedDay) }
    },
    template: `
      <NutritionWeekChart v-bind="args" v-model:selected-day="selectedDay" />
      <output>{{ selectedDay ?? 'Konec období' }}</output>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    const column = canvas.getByRole('button', { name: /4\. 12\. 2026/ })
    const output = canvas.getByRole('status')
    await userEvent.click(column)
    await expect(column).toHaveAttribute('aria-pressed', 'true')
    await expect(output).toHaveTextContent(day.day)
    await userEvent.click(column)
    await expect(column).toHaveAttribute('aria-pressed', 'false')
    await expect(output).toHaveTextContent('Konec období')
  },
}
