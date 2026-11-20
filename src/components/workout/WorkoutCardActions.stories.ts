import type { Meta, StoryObj } from '@storybook/vue3-vite'
import WorkoutCardActions from './WorkoutCardActions.vue'

const meta = {
  title: 'Workout/WorkoutCardActions',
  component: WorkoutCardActions,
  tags: ['autodocs'],
  args: { title: 'Celé tělo A' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=444-1864' },
  },
} satisfies Meta<typeof WorkoutCardActions>

export default meta
export const Default: StoryObj<typeof meta> = {}
