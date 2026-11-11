import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import DayNavigator from './DayNavigator.vue'

const meta = {
  title: 'Nutrition/DayNavigator',
  component: DayNavigator,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=15-75' },
  },
  args: { label: 'Dnes, 26.10.', onPrev: fn(), onNext: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof DayNavigator>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByText('Dnes, 26.10.')).toBeInTheDocument()
    await expect(canvasElement.querySelector('[data-icon="calendar-inactive"]')).toBeInTheDocument()
    const prev = canvas.getByRole('button', { name: 'Předchozí den' })
    const next = canvas.getByRole('button', { name: 'Následující den' })
    await expect(getComputedStyle(prev.querySelector('.app-icon')!).transform).toBe('matrix(0, 1, -1, 0, 0, 0)')
    await expect(getComputedStyle(next.querySelector('.app-icon')!).transform).toBe('matrix(0, -1, 1, 0, 0, 0)')
    await expect(getComputedStyle(canvas.getByRole('navigation')).color).toBe('rgb(0, 0, 0)')
    await userEvent.click(prev)
    await expect(args.onPrev).toHaveBeenCalledOnce()
    await expect(args.onNext).not.toHaveBeenCalled()
    await userEvent.click(next)
    await expect(args.onNext).toHaveBeenCalledOnce()
  },
}

export const OtherDay: Story = {
  args: { label: 'Út, 21.10.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Út, 21.10.')).toBeInTheDocument()
    await expect(canvas.queryByText('Dnes, 26.10.')).toBeNull()
  },
}

export const KeyboardNavigation: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Předchozí den' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onPrev).toHaveBeenCalledOnce()
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Následující den' })).toHaveFocus()
    await userEvent.keyboard(' ')
    await expect(args.onNext).toHaveBeenCalledOnce()
  },
}
