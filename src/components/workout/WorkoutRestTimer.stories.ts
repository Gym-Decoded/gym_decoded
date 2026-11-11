import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import WorkoutRestTimer from './WorkoutRestTimer.vue'

const meta = {
  title: 'Workout/WorkoutRestTimer',
  component: WorkoutRestTimer,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=67-1180' },
  },
  argTypes: {
    seconds: { control: { type: 'range', min: 0, max: 120, step: 5 } },
  },
  args: { totalSeconds: 120, onFinished: fn() },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof WorkoutRestTimer>

export default meta
type Story = StoryObj<typeof meta>

const fillRatio = (canvasElement: HTMLElement) => {
  const track = canvasElement.querySelector<HTMLElement>('.workout-rest-timer__track')!
  const fill = canvasElement.querySelector<HTMLElement>('.workout-rest-timer__fill')!
  return fill.getBoundingClientRect().width / track.getBoundingClientRect().width
}

export const Seconds120: Story = {
  args: { seconds: 120 },
  play: async ({ canvas, canvasElement }) => {
    const time = canvas.getByRole('timer')
    await expect(time).toHaveTextContent('2:00')
    await expect(getComputedStyle(time).color).toBe('rgb(25, 74, 138)')
    await expect(canvas.getByText('Odpočívej. Další cvik je připravený.')).toBeInTheDocument()

    const bar = canvas.getByRole('progressbar', { name: 'Zbývající pauza' })
    await expect(bar).toHaveAttribute('aria-valuenow', '120')
    await expect(bar.getBoundingClientRect().width).toBe(297)
    await expect(getComputedStyle(bar).backgroundColor).toBe('rgb(212, 218, 232)')
    await expect(fillRatio(canvasElement)).toBe(1)
  },
}

export const Seconds90: Story = {
  args: { seconds: 90 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('1:30')
    await expect(fillRatio(canvasElement)).toBeCloseTo(0.75, 2)
  },
}

export const Seconds60: Story = {
  args: { seconds: 60 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('1:00')
    await expect(canvas.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '1:00')
    await expect(fillRatio(canvasElement)).toBeCloseTo(0.5, 2)
    const fill = canvasElement.querySelector<HTMLElement>('.workout-rest-timer__fill')!
    await expect(getComputedStyle(fill).backgroundColor).toBe('rgb(1, 103, 238)')
  },
}

export const Seconds5: Story = {
  args: { seconds: 5 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('0:05')
    await expect(canvas.getByText('Odpočívej. Další cvik je připravený.')).toBeInTheDocument()
    await expect(fillRatio(canvasElement)).toBeCloseTo(5 / 120, 2)
  },
}

export const Seconds0: Story = {
  args: { seconds: 0 },
  play: async ({ canvas, canvasElement, args }) => {
    const time = canvas.getByRole('timer')
    await expect(time).toHaveTextContent('0:00')
    await expect(getComputedStyle(time).color).toBe('rgb(23, 212, 116)')
    await expect(canvas.getByText('Pauza skončila. Můžeš pokračovat.')).toBeInTheDocument()
    await expect(canvas.queryByText('Odpočívej. Další cvik je připravený.')).toBeNull()
    await expect(fillRatio(canvasElement)).toBe(0)
    await expect(args.onFinished).not.toHaveBeenCalled()
  },
}

export const CustomTotal: Story = {
  args: { seconds: 45, totalSeconds: 90 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('0:45')
    await expect(canvas.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '90')
    await expect(fillRatio(canvasElement)).toBeCloseTo(0.5, 2)
  },
}

/** Live countdown driven by the `running` prop (shortened interval keeps the test fast). */
export const Running: Story = {
  args: { running: true, intervalMs: 40, 'onUpdate:seconds': fn() },
  render: (args) => ({
    components: { WorkoutRestTimer },
    setup: () => ({ args, seconds: ref(3) }),
    template: '<WorkoutRestTimer v-bind="args" v-model:seconds="seconds" />',
  }),
  play: async ({ canvas, args }) => {
    await waitFor(() => expect(canvas.getByRole('timer')).toHaveTextContent('0:00'), { timeout: 3000 })
    await expect(args['onUpdate:seconds']).toHaveBeenLastCalledWith(0)
    await expect(args.onFinished).toHaveBeenCalledOnce()
    await expect(canvas.getByText('Pauza skončila. Můžeš pokračovat.')).toBeInTheDocument()
  },
}

export const Paused: Story = {
  args: { seconds: 60, running: false, intervalMs: 10 },
  play: async ({ canvas, args }) => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(canvas.getByRole('timer')).toHaveTextContent('1:00')
    await expect(args.onFinished).not.toHaveBeenCalled()
  },
}
