import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import MealIngredientRow from './MealIngredientRow.vue'

const meta = {
  title: 'Nutrition/MealIngredientRow',
  component: MealIngredientRow,
  tags: ['autodocs'],
  args: { name: 'Kuřecí prsa', details: '100 g · 165 kcal', onEdit: fn() },
  decorators: [() => ({ template: '<div style="max-width: 313px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=421-1849' },
  },
} satisfies Meta<typeof MealIngredientRow>

export default meta
type Story = StoryObj<typeof meta>

export const ReadOnly: Story = {}
export const Editable: Story = {
  args: { editable: true },
  play: async ({ canvas, userEvent, args }) => {
    const row = canvas.getByRole('button', { name: /Kuřecí prsa.*100 g/ })
    await expect(row.getBoundingClientRect().height).toBe(47)
    await userEvent.click(row)
    await expect(args.onEdit).toHaveBeenCalledOnce()
  },
}
