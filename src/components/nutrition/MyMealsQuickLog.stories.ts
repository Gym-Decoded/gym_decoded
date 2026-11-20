import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import MyMealsQuickLog from './MyMealsQuickLog.vue'

const meta = {
  title: 'Nutrition/MyMealsQuickLog',
  component: MyMealsQuickLog,
  tags: ['autodocs'],
  args: { onCompose: fn(), onMoreMethods: fn() },
  decorators: [() => ({ template: '<div style="max-width: 361px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=428-1828' },
  },
} satisfies Meta<typeof MyMealsQuickLog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Sestavit vlastní jídlo' }))
    await expect(args.onCompose).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: 'Další způsoby zápisu' }))
    await expect(args.onMoreMethods).toHaveBeenCalledOnce()
  },
}
export const ComposeOnly: Story = { args: { showMoreMethods: false } }
