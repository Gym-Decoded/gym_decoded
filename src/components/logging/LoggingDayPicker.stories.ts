import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { computed, ref } from 'vue'
import LoggingDayPicker from './LoggingDayPicker.vue'

const meta = {
  title: 'Logging/LoggingDayPicker',
  component: LoggingDayPicker,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=58-1113' },
  },
  args: { label: 'Dnes, 7. 11.', onPrev: fn(), onNext: fn(), onToday: fn() },
  decorators: [() => ({ template: '<div style="width: 361px; background: var(--color-neutral-100)"><story /></div>' })],
} satisfies Meta<typeof LoggingDayPicker>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const date = canvas.getByRole('button', { name: 'Dnes, 7. 11.' })
    await expect(date.querySelector('img')).toHaveAttribute('width', '13')
    await expect(getComputedStyle(date).color).toBe('rgb(0, 0, 0)')
    const row = canvasElement.querySelector('.logging-day-picker__row') as HTMLElement
    await expect(getComputedStyle(row).paddingTop).toBe('16px')

    const prev = canvas.getByRole('button', { name: 'Předchozí den' })
    const next = canvas.getByRole('button', { name: 'Další den' })
    await expect(prev.querySelector('[data-icon="arrow-sm"]')).toBeInTheDocument()
    await expect(getComputedStyle(prev.querySelector('.app-icon') as HTMLElement).transform).not.toBe('none')

    await userEvent.click(prev)
    await expect(args.onPrev).toHaveBeenCalledOnce()
    await userEvent.click(next)
    await expect(args.onNext).toHaveBeenCalledOnce()
    await userEvent.click(date)
    await expect(args.onToday).toHaveBeenCalledOnce()
  },
}

export const CustomLabel: Story = {
  args: { label: 'Včera, 6. 11.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Včera, 6. 11.' })).toBeVisible()
  },
}

const DAYS = ['Včera, 6. 11.', 'Dnes, 7. 11.', 'Zítra, 8. 11.']

/** Mirrors the Figma prototype: arrows switch yesterday/today/tomorrow, the date resets to today. */
export const PrototypeNavigation: Story = {
  render: (args) => ({
    components: { LoggingDayPicker },
    setup() {
      const index = ref(1)
      const label = computed(() => DAYS[index.value])
      return {
        args,
        label,
        prev: () => (index.value = Math.max(0, index.value - 1)),
        next: () => (index.value = Math.min(DAYS.length - 1, index.value + 1)),
        today: () => (index.value = 1),
      }
    },
    template: '<LoggingDayPicker v-bind="args" :label="label" @prev="prev" @next="next" @today="today" />',
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí den' }))
    await expect(canvas.getByRole('button', { name: 'Včera, 6. 11.' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Další den' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Další den' }))
    const tomorrow = canvas.getByRole('button', { name: 'Zítra, 8. 11.' })
    await expect(tomorrow).toBeVisible()

    tomorrow.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('button', { name: 'Dnes, 7. 11.' })).toBeVisible()
  },
}
