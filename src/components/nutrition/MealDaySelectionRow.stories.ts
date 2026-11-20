import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import MealDaySelectionRow from './MealDaySelectionRow.vue'

const meta = {
  title: 'Nutrition/MealDaySelectionRow',
  component: MealDaySelectionRow,
  tags: ['autodocs'],
  args: { label: 'Část dne', value: 'Vyber část dne', onSelect: fn() },
  decorators: [() => ({ template: '<div style="max-width: 345px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=428-1819' },
  },
} satisfies Meta<typeof MealDaySelectionRow>

export default meta
type Story = StoryObj<typeof meta>

export const Picker: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Část dne Vyber část dne' }))
    await expect(args.onSelect).toHaveBeenCalledOnce()
  },
}

export const Option: Story = {
  args: { label: 'Snídaně', value: undefined },
  parameters: { design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=428-1824' } },
}
