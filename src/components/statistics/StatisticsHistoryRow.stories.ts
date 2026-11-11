import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import StatisticsHistoryRow from './StatisticsHistoryRow.vue'

const meta = {
  title: 'Statistics/StatisticsHistoryRow',
  component: StatisticsHistoryRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=110-395' },
  },
  args: { date: '2026-11-07', weightKg: 20 },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof StatisticsHistoryRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const date = canvas.getByText('7. 11. 2026')
    await expect(date.tagName).toBe('TIME')
    await expect(date).toHaveAttribute('datetime', '2026-11-07')
    await expect(getComputedStyle(date).color).toBe('rgb(26, 26, 26)')

    const value = canvas.getByText('20 kg')
    await expect(getComputedStyle(value).color).toBe('rgb(25, 74, 138)')
    await expect(getComputedStyle(value).fontWeight).toBe('600')

    const row = canvasElement.querySelector('.statistics-history-row') as HTMLElement
    await expect(getComputedStyle(row).paddingTop).toBe('12px')
    await expect(value.getBoundingClientRect().right).toBeCloseTo(row.getBoundingClientRect().right, 0)
  },
}

export const BodyWeight: Story = {
  args: { date: '2026-10-20', weightKg: 73.6 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('20. 10. 2026')).toBeInTheDocument()
    await expect(canvas.getByText('73,6 kg')).toBeInTheDocument()
  },
}
