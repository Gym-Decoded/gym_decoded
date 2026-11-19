import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import CommunityClearButton from './CommunityClearButton.vue'

const meta = {
  title: 'Community/CommunityClearButton',
  component: CommunityClearButton,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1755' },
  },
  args: { onClick: fn() },
} satisfies Meta<typeof CommunityClearButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Smazat dotaz' })
    const style = getComputedStyle(button)
    await expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(style.borderRadius).toBe('8px')
    const rect = button.getBoundingClientRect()
    await expect(rect.width).toBe(44)
    await expect(rect.height).toBe(44)
    const icon = button.querySelector<HTMLElement>('[data-icon="close-20"]')!
    await expect(getComputedStyle(icon).backgroundColor).toBe('rgb(28, 63, 109)')

    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
