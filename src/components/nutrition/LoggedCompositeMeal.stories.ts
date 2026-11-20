import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import LoggedCompositeMeal from './LoggedCompositeMeal.vue'

const meta = {
  title: 'Nutrition/LoggedCompositeMeal',
  component: LoggedCompositeMeal,
  tags: ['autodocs'],
  args: { name: 'Kuře s rýží', kcal: 349, onOpen: fn() },
  decorators: [() => ({ template: '<div style="max-width: 329px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=434-1859' },
  },
} satisfies Meta<typeof LoggedCompositeMeal>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const meal = canvas.getByRole('button', { name: /Kuře s rýží.*349 kcal/ })
    await userEvent.click(meal)
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}
