import type { Meta, StoryObj } from '@storybook/vue3-vite'
import StatisticsDropdown from './StatisticsDropdown.vue'

type DropdownArgs = {
  label: string
  modelValue: string
  options: readonly { value: string; label: string }[]
  open?: boolean
}

const meta = {
  title: 'Statistics/StatisticsDropdown',
  tags: ['autodocs'],
  render: (args) => ({
    components: { StatisticsDropdown },
    setup: () => ({ args }),
    template: '<StatisticsDropdown v-bind="args" />',
  }),
  args: {
    label: 'Statistiky',
    modelValue: 'weight',
    options: [
      { value: 'weight', label: 'Váha' },
      { value: 'nutrition', label: 'Strava' },
      { value: 'exercises', label: 'Cviky' },
    ],
  },
  decorators: [() => ({ template: '<div style="max-width: 361px; padding-bottom: 160px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=460-1884' },
  },
} satisfies Meta<DropdownArgs>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}
export const Open: Story = {
  args: { open: true, modelValue: 'exercises' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=462-5519' },
  },
}

export const Option: Story = {
  args: { open: true, options: [{ value: 'weight', label: 'Váha' }] },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=460-1888' },
  },
}
