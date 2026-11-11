import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import E1rmHistoryRow from './E1rmHistoryRow.vue'

const meta = {
  title: 'Statistics/E1rmHistoryRow',
  component: E1rmHistoryRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=122-381' },
  },
  args: { date: '2026-11-07', loadKg: 20, reps: 10, onInfo: fn() },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof E1rmHistoryRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const date = canvas.getByText('7. 11. 2026')
    await expect(date).toHaveAttribute('datetime', '2026-11-07')
    const value = canvas.getByText('26,7 kg')
    await expect(getComputedStyle(value).color).toBe('rgb(25, 74, 138)')

    const row = canvasElement.querySelector('.e1rm-history-row') as HTMLElement
    await expect(row.getBoundingClientRect().height).toBe(52)

    const info = canvas.getByRole('button', { name: 'Detail záznamu 7. 11. 2026' })
    await expect(info).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(info.getBoundingClientRect().width).toBe(44)
    await expect(info.querySelector('.info-icon')).toBeInTheDocument()

    await userEvent.click(info)
    await expect(args.onInfo).toHaveBeenCalledOnce()
    await expect(args.onInfo).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-11-07', loadKg: 20, reps: 10, e1rmKg: expect.closeTo(26.667, 2) }),
    )
  },
}

export const SingleRep: Story = {
  args: { date: '2026-10-20', loadKg: 40, reps: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('20. 10. 2026')).toBeInTheDocument()
    // Brzycki with one repetition equals the actual load.
    await expect(canvas.getByText('40 kg')).toBeInTheDocument()
  },
}

export const InvalidReps: Story = {
  args: { loadKg: 20, reps: 40 },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('—')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: /Detail záznamu/ }))
    await expect(args.onInfo).toHaveBeenCalledWith(expect.objectContaining({ reps: 40, e1rmKg: null }))
  },
}

export const KeyboardInfo: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: /Detail záznamu/ })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onInfo).toHaveBeenCalledOnce()
  },
}
