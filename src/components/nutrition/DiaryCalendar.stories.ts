import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import DiaryCalendar from './DiaryCalendar.vue'

const days = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'].map((label, index) => ({
  date: `2026-11-${String(2 + index).padStart(2, '0')}`,
  dateLabel: `${2 + index}. 11.`,
  label,
  logged: true,
}))

const meta = {
  title: 'Nutrition/DiaryCalendar',
  component: DiaryCalendar,
  tags: ['autodocs'],
  args: { label: 'Dnes', days, modelValue: '2026-11-08', onOpen: fn() },
  decorators: [() => ({ template: '<div style="max-width: 361px"><story /></div>' })],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=428-1806' },
  },
} satisfies Meta<typeof DiaryCalendar>

export default meta
type Story = StoryObj<typeof meta>

export const Week: Story = {
  render: (args) => ({
    components: { DiaryCalendar },
    setup: () => ({ args, selected: ref(args.modelValue) }),
    template: '<DiaryCalendar v-bind="args" v-model="selected" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const sunday = canvas.getByRole('button', { name: 'Ne, 8. 11., zapsáno' })
    const monday = canvas.getByRole('button', { name: 'Po, 2. 11., zapsáno' })
    await expect(sunday).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(monday)
    await expect(monday).toHaveAttribute('aria-pressed', 'true')
    await expect(sunday).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(canvas.getByRole('button', { name: 'Dnes' }))
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}
