import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MealCompositionHeader from './MealCompositionHeader.vue'

const meta = {
  title: 'Nutrition/MealCompositionHeader',
  component: MealCompositionHeader,
  tags: ['autodocs'],
  args: { name: 'Kuře s rýží', portion: '1 porce', kcal: 349 },
  decorators: [() => ({ template: '<div style="max-width: 313px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=421-1839' },
  },
} satisfies Meta<typeof MealCompositionHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
