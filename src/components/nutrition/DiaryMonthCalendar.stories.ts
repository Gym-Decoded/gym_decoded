import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import DiaryMonthCalendar from './DiaryMonthCalendar.vue'

const meta = {
  title: 'Nutrition/DiaryMonthCalendar',
  component: DiaryMonthCalendar,
  tags: ['autodocs'],
  args: {
    today: '2026-11-22',
    modelValue: '2026-11-22',
    month: '2026-11-22',
    loggedDays: ['2026-11-02', '2026-11-20', '2026-11-22'],
    onClose: fn(),
  },
  decorators: [() => ({ template: '<div style="max-width: 361px; background: var(--color-neutral-100)"><story /></div>' })],
} satisfies Meta<typeof DiaryMonthCalendar>

export default meta
type Story = StoryObj<typeof meta>

export const Month: Story = {
  render: (args) => ({
    components: { DiaryMonthCalendar },
    setup: () => ({ args, selected: ref(args.modelValue), month: ref(args.month) }),
    template: '<DiaryMonthCalendar v-bind="args" v-model="selected" v-model:month="month" /><output data-testid="selected">{{ selected }}</output>',
  }),
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'listopad 2026' })).toBeInTheDocument()
    // November 2026 starts on Sunday: six blank cells before the 1st.
    const grid = canvasElement.querySelector('.month-calendar__grid')!
    await expect(grid.querySelectorAll('button')).toHaveLength(30)
    const today = canvas.getByRole('button', { name: 'neděle 22. listopadu 2026, zapsáno' })
    await expect(today).toHaveAttribute('aria-pressed', 'true')
    await expect(today).toHaveAttribute('aria-current', 'date')
    await expect(canvas.getByRole('button', { name: 'sobota 21. listopadu 2026, bez záznamu' })).toBeInTheDocument()

    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí měsíc' }))
    await expect(canvas.getByRole('heading', { name: 'říjen 2026' })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: /^čtvrtek 15\. října 2026/ }))
    await expect(canvas.getByTestId('selected')).toHaveTextContent('2026-10-15')
    await expect(args.onClose).toHaveBeenCalledOnce()

    await userEvent.click(canvas.getByRole('button', { name: 'Další měsíc' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Další měsíc' }))
    await expect(canvas.getByRole('heading', { name: 'prosinec 2026' })).toBeInTheDocument()
  },
}
