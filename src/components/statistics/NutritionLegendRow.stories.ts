import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import NutritionLegendRow from './NutritionLegendRow.vue'

const meta = {
  title: 'Statistics/NutritionLegendRow',
  component: NutritionLegendRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=148-1771' },
  },
  argTypes: {
    type: { control: 'select', options: ['breakfast', 'lunch', 'dinner', 'snack', 'protein', 'carbs', 'fat'] },
  },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof NutritionLegendRow>

export default meta
type Story = StoryObj<typeof meta>

function legendPlay(label: string, value: string, dotColor: string): Story['play'] {
  return async ({ canvas, canvasElement }) => {
    const labelEl = canvas.getByText(label)
    await expect(getComputedStyle(labelEl).color).toBe('rgb(26, 26, 26)')
    const valueEl = canvas.getByText(value)
    await expect(getComputedStyle(valueEl).color).toBe('rgb(28, 63, 109)')
    const dot = canvasElement.querySelector('.nutrition-legend-row__dot') as HTMLElement
    await expect(dot).toHaveAttribute('aria-hidden', 'true')
    await expect(getComputedStyle(dot).backgroundColor).toBe(dotColor)
    await expect(dot.getBoundingClientRect().width).toBe(10)
    const row = canvasElement.querySelector('.nutrition-legend-row') as HTMLElement
    await expect(row.getBoundingClientRect().height).toBe(22)
  }
}

/** Type=Snídaně */
export const Breakfast: Story = {
  args: { type: 'breakfast', value: '600 kcal · 33,3 %' },
  play: legendPlay('Snídaně', '600 kcal · 33,3 %', 'rgb(28, 63, 109)'),
}

/** Type=Oběd */
export const Lunch: Story = {
  args: { type: 'lunch', value: '700 kcal · 38,9 %' },
  play: legendPlay('Oběd', '700 kcal · 38,9 %', 'rgb(1, 103, 238)'),
}

/** Type=Večeře */
export const Dinner: Story = {
  args: { type: 'dinner', value: '500 kcal · 27,8 %' },
  play: legendPlay('Večeře', '500 kcal · 27,8 %', 'rgb(37, 130, 254)'),
}

/** Type=Protein */
export const Protein: Story = {
  args: { type: 'protein', value: '142 g / den' },
  play: legendPlay('Protein', '142 g / den', 'rgb(255, 179, 62)'),
}

/** Type=Sacharidy */
export const Carbs: Story = {
  args: { type: 'carbs', value: '232 g / den' },
  play: legendPlay('Sacharidy', '232 g / den', 'rgb(43, 187, 176)'),
}

/** Type=Tuky */
export const Fats: Story = {
  args: { type: 'fat', value: '69 g / den' },
  play: legendPlay('Tuky', '69 g / den', 'rgb(109, 12, 142)'),
}

export const CustomLabel: Story = {
  args: { type: 'lunch', label: 'Svačina', value: '250 kcal · 12 %' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Svačina')).toBeInTheDocument()
    await expect(canvas.queryByText('Oběd')).toBeNull()
  },
}
