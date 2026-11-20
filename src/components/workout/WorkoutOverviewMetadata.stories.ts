import type { Meta, StoryObj } from '@storybook/vue3-vite'
import WorkoutOverviewMetadata from './WorkoutOverviewMetadata.vue'

const meta = {
  title: 'Workout/WorkoutOverviewMetadata',
  component: WorkoutOverviewMetadata,
  tags: ['autodocs'],
  args: { summary: 'SÍLA  ·  65 MIN  ·  ~460 KCAL' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=448-1858' },
  },
} satisfies Meta<typeof WorkoutOverviewMetadata>

export default meta
export const Default: StoryObj<typeof meta> = {}
