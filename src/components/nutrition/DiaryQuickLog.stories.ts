import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import DiaryQuickLog from './DiaryQuickLog.vue'

const meta = {
  title: 'Nutrition/DiaryQuickLog',
  component: DiaryQuickLog,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=302-106' },
  },
  args: { onLog: fn() },
} satisfies Meta<typeof DiaryQuickLog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: 'Zapsat' })
    await expect(button).toHaveTextContent('+ Zapsat')
    const style = getComputedStyle(button)
    await expect(style.backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(style.color).toBe('rgb(25, 74, 138)')
    await expect(style.borderRadius).toBe('8px')
    await expect(style.fontSize).toBe('14px')
    await expect(style.fontWeight).toBe('600')
    const { width, height } = button.getBoundingClientRect()
    await expect([width, height]).toEqual([108, 44])
    await userEvent.click(button)
    await expect(args.onLog).toHaveBeenCalledOnce()
  },
}

export const CustomLabel: Story = {
  args: { label: 'Zapsat jídlo' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Zapsat jídlo' })).toHaveTextContent('+ Zapsat jídlo')
  },
}

export const KeyboardActivation: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Zapsat' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    await expect(args.onLog).toHaveBeenCalledTimes(2)
  },
}
