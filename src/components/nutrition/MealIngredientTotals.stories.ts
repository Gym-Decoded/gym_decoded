import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MealIngredientTotals from './MealIngredientTotals.vue'

const meta = {
  title: 'Nutrition/MealIngredientTotals',
  component: MealIngredientTotals,
  tags: ['autodocs'],
  args: { weightGrams: 300, proteinGrams: 37, carbGrams: 39, fatGrams: 4 },
  decorators: [() => ({ template: '<div style="max-width: 313px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=421-1856' },
  },
} satisfies Meta<typeof MealIngredientTotals>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
