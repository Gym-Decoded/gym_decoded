import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { computed, ref } from 'vue'
import { expect } from 'storybook/test'
import DayNavigator from './DayNavigator.vue'
import KcalHeader from './KcalHeader.vue'
import MacroDetails from './MacroDetails.vue'
import MacroProgress from './MacroProgress.vue'
import MealSection from './MealSection.vue'
import WaterCounter from './WaterCounter.vue'
import type { MacroDetailGroup, MealItem } from './types'
import type { MealType } from '../../lib/nutrition'

const macroGroups: MacroDetailGroup[] = [
  {
    macro: 'protein',
    title: 'Bílkoviny',
    items: [
      { label: 'Živočišné bílkoviny', current: 32, goal: 100 },
      { label: 'Rostlinné bílkoviny', current: 19, goal: 59 },
    ],
  },
  {
    macro: 'carbs',
    title: 'Sacharidy',
    items: [
      { label: 'Cukry', current: 24, goal: 50 },
      { label: 'Vláknina', current: 12, goal: 30 },
      { label: 'Škroby', current: 86, goal: 200 },
    ],
  },
  {
    macro: 'fat',
    title: 'Tuky',
    items: [
      { label: 'Nasycené mastné kyseliny', current: 6, goal: 20 },
      { label: 'Mononenasycené tuky', current: 10, goal: 35 },
      { label: 'Polynenasycené tuky', current: 6, goal: 25 },
    ],
  },
]

const meta = {
  title: 'Nutrition/DiaryOverview',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=45-1061' },
  },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => ({
    components: { DayNavigator, KcalHeader, MacroDetails, MacroProgress, MealSection, WaterCounter },
    setup() {
      const day = ref(0)
      const water = ref(1250)
      const expanded = ref(false)
      const meals = ref<{ meal: MealType; items: MealItem[] }[]>([
        {
          meal: 'breakfast',
          items: [
            { id: 1, name: 'Ovesná kaše', portion: '1 porce · 250 g', kcal: 320 },
            { id: 2, name: 'Banán', portion: '1 kus · 120 g', kcal: 107 },
          ],
        },
        { meal: 'lunch', items: [{ id: 3, name: 'Kuřecí prsa s rýží', portion: '1 porce · 350 g', kcal: 548 }] },
        { meal: 'dinner', items: [] },
      ])
      const consumed = computed(() =>
        meals.value.reduce((sum, meal) => sum + meal.items.reduce((s, item) => s + item.kcal, 0), 0),
      )
      const dayLabel = computed(() => {
        if (day.value === 0) return 'Dnes, 26.10.'
        const date = new Date(2025, 9, 26 + day.value)
        return `${date.getDate()}.${date.getMonth() + 1}.`
      })
      const removeItem = (meal: MealType, item: MealItem) => {
        const section = meals.value.find((m) => m.meal === meal)
        if (section) section.items = section.items.filter((i) => i.id !== item.id)
      }
      return { day, water, expanded, meals, macroGroups, consumed, dayLabel, removeItem }
    },
    template: `
      <div style="display: flex; flex-direction: column; gap: 16px; width: 393px; padding: 32px 16px; border-radius: 64px; background: var(--color-neutral-bar)">
        <div style="border-radius: 16px; background: var(--color-neutral-100)">
          <DayNavigator :label="dayLabel" @prev="day--" @next="day++" />
          <div style="display: flex; flex-direction: column; margin-top: 16px; padding: 16px">
            <KcalHeader :consumed="consumed" :goal="2650" />
            <div style="display: flex; justify-content: space-evenly">
              <MacroProgress macro="protein" :current="51" :goal="159" />
              <MacroProgress macro="fat" :current="22" :goal="80" />
              <MacroProgress macro="carbs" :current="122" :goal="286" />
            </div>
            <MacroDetails v-model:expanded="expanded" :groups="macroGroups" />
          </div>
        </div>
        <WaterCounter v-model:amount-ml="water" :goal-ml="2000" />
        <MealSection
          v-for="section in meals"
          :key="section.meal"
          :meal="section.meal"
          :items="section.items"
          @delete="removeItem(section.meal, $event)"
        />
      </div>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('975')).toBeInTheDocument()
    await expect(canvas.getByText('1675')).toBeInTheDocument()
    await expect(canvas.getByText('427 kcal')).toBeInTheDocument()
    await expect(canvas.getByText('Co si dáš k večeři?')).toBeInTheDocument()

    await userEvent.click(canvas.getByRole('button', { name: 'Následující den' }))
    await expect(canvas.getByText('27.10.')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí den' }))
    await expect(canvas.getByText('Dnes, 26.10.')).toBeInTheDocument()

    await expect(canvas.getByText('1,25 / 2 l')).toBeInTheDocument()
    await expect(canvas.queryByRole('button', { name: /^Přidat \d+ ml$/ })).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: 'Podrobnosti maker' }))
    const closeToggles = canvas.getAllByRole('button', { name: 'Skrýt podrobnosti' })
    await expect(closeToggles).toHaveLength(2)
    for (const toggle of closeToggles) await expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(canvas.getByRole('button', { name: /^Banán/ }))
    await userEvent.click(canvas.getByRole('button', { name: 'Smazat Banán' }))
    await expect(canvas.queryByText('Banán')).toBeNull()
    await expect(canvas.getByText('868')).toBeInTheDocument()
    await expect(canvas.getByText('320 kcal', { selector: '.meal-section__total' })).toBeInTheDocument()
  },
}
