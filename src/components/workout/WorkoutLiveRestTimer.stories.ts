import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import WorkoutLiveRestTimer from './WorkoutLiveRestTimer.vue'

const meta = {
  title: 'Workout/WorkoutLiveRestTimer',
  component: WorkoutLiveRestTimer,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=102-410' },
  },
  argTypes: {
    tick: { control: 'inline-radio', options: ['A', 'B'] },
  },
  args: { seconds: 90, onFinished: fn() },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof WorkoutLiveRestTimer>

export default meta
type Story = StoryObj<typeof meta>

export const TickA: Story = {
  args: { tick: 'A' },
  play: async ({ canvas, canvasElement }) => {
    const time = canvas.getByRole('timer')
    await expect(time).toHaveTextContent('90 s')
    await expect(getComputedStyle(time).color).toBe('rgb(25, 74, 138)')
    await expect(canvas.getByText('Odpočívej. Pokračuj po skončení pauzy.')).toBeInTheDocument()
    await expect(canvasElement.querySelector('.workout-live-rest-timer')).toHaveAttribute('data-tick', 'A')
  },
}

export const TickB: Story = {
  args: { tick: 'B' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('90 s')
    await expect(canvasElement.querySelector('.workout-live-rest-timer')).toHaveAttribute('data-tick', 'B')
  },
}

export const ArbitrarySeconds: Story = {
  args: { seconds: 245 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('245 s')
  },
}

/** Ticks every `intervalMs`, alternating A/B, and emits `finished` at 0 (shortened interval for the test). */
export const Running: Story = {
  args: { running: true, intervalMs: 40, 'onUpdate:seconds': fn(), 'onUpdate:tick': fn() },
  render: (args) => ({
    components: { WorkoutLiveRestTimer },
    setup: () => ({ args, seconds: ref(3), tick: ref<'A' | 'B'>('A') }),
    template: '<WorkoutLiveRestTimer v-bind="args" v-model:seconds="seconds" v-model:tick="tick" />',
  }),
  play: async ({ canvas, canvasElement, args }) => {
    await waitFor(() => expect(canvas.getByRole('timer')).toHaveTextContent('0 s'), { timeout: 3000 })
    await expect(args.onFinished).toHaveBeenCalledOnce()
    await expect(args['onUpdate:seconds']).toHaveBeenLastCalledWith(0)
    // Three elapsed seconds → A→B→A→B.
    await expect(canvasElement.querySelector('.workout-live-rest-timer')).toHaveAttribute('data-tick', 'B')
    await expect(args['onUpdate:tick']).toHaveBeenLastCalledWith('B')
  },
}

export const Paused: Story = {
  args: { running: false, intervalMs: 10 },
  play: async ({ canvas, args }) => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(canvas.getByRole('timer')).toHaveTextContent('90 s')
    await expect(args.onFinished).not.toHaveBeenCalled()
  },
}
