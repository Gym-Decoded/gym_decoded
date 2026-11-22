import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import CardioTracker from './CardioTracker.vue'
import type { CardioClock } from './cardio'

const meta = {
  title: 'Workout/CardioTracker',
  component: CardioTracker,
  tags: ['autodocs'],
  args: { name: 'Běžecký pás', onSave: fn(), onSkip: fn() },
  decorators: [() => ({ template: '<div style="width: 361px; padding: 16px; background: white"><story /></div>' })],
} satisfies Meta<typeof CardioTracker>

export default meta
type Story = StoryObj<typeof meta>

const withClock = (initial: CardioClock) => (args: Record<string, unknown>) => ({
  components: { CardioTracker },
  setup: () => ({ args, state: ref<CardioClock>(initial) }),
  template: `
    <CardioTracker v-bind="args" v-model:clock="state" />
    <output data-testid="running">{{ state.runningSince != null }}</output>
  `,
})

export const Stopwatch: Story = {
  args: { mode: 'stopwatch', targetSpeedKmh: 6, targetInclinePct: 5 },
  render: withClock({ accumulatedMs: 65_000, runningSince: null }),
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('1:05')
    await expect(canvas.getByText('Pozastaveno')).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: 'Pokračovat' }))
    await expect(canvas.getByTestId('running')).toHaveTextContent('true')
    await expect(canvas.getByText('Měřím')).toBeVisible()
    await waitFor(() => expect(canvas.getByRole('timer')).toHaveTextContent('1:06'), { timeout: 2500 })
    await userEvent.click(canvas.getByRole('button', { name: 'Pauza' }))
    await expect(canvas.getByTestId('running')).toHaveTextContent('false')

    // Parameters start from the routine targets; all of them are optional.
    await expect(canvas.getByLabelText('Rychlost')).toHaveValue('6')
    await userEvent.type(canvas.getByLabelText('Průměrný tep'), '300')
    await expect(canvas.getByRole('button', { name: 'Uložit kardio' })).toBeDisabled()
    await userEvent.clear(canvas.getByLabelText('Průměrný tep'))
    await userEvent.type(canvas.getByLabelText('Průměrný tep'), '142')

    await userEvent.click(canvas.getByRole('button', { name: 'Uložit kardio' }))
    await expect(args.onSave).toHaveBeenCalledWith(
      expect.objectContaining({ speed_kmh: 6, incline_pct: 5, level: null, avg_heart_rate: 142, distance_km: null }),
    )
    const saved = (args.onSave as ReturnType<typeof fn>).mock.calls[0]![0] as { duration_seconds: number }
    await expect(saved.duration_seconds).toBeGreaterThanOrEqual(66)
  },
}

export const TimerFinished: Story = {
  args: { mode: 'timer', targetSeconds: 600 },
  render: withClock({ accumulatedMs: 600_000, runningSince: null }),
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('0:00')
    await expect(canvas.getByRole('timer')).toHaveAccessibleName('Zbývá 0:00')
    await expect(canvas.getByText('Čas vypršel – ulož výsledek.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Pokračovat' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Uložit kardio' }))
    await expect(args.onSave).toHaveBeenCalledWith(expect.objectContaining({ duration_seconds: 600 }))
  },
}

export const TimerCountsDown: Story = {
  args: { mode: 'timer', targetSeconds: 1200 },
  render: withClock({ accumulatedMs: 0, runningSince: null }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('20:00')
    await expect(canvas.getByRole('button', { name: 'Uložit kardio' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Start' }))
    await waitFor(() => expect(canvas.getByRole('timer')).toHaveTextContent('19:59'), { timeout: 2500 })
  },
}

export const ChooseAtStart: Story = {
  args: { mode: 'stopwatch', targetSeconds: null },
  render: (args) => ({
    components: { CardioTracker },
    setup: () => ({ args, state: ref<CardioClock>({ accumulatedMs: 0, runningSince: null }) }),
    template: `
      <CardioTracker v-bind="args" v-model:clock="state" />
      <output data-testid="state">{{ state.mode }}/{{ state.targetSeconds }}</output>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    // Nothing was set in the routine: the measurement and its length are chosen before starting.
    await expect(canvas.getByRole('radio', { name: 'Stopky' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(canvas.getByRole('radio', { name: 'Časovač' }))
    await expect(canvas.getByText('Zadej dobu, kterou má časovač odpočítat.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Start' })).toBeDisabled()

    await userEvent.type(canvas.getByLabelText('Doba časovače'), '15')
    await expect(canvas.getByRole('timer')).toHaveTextContent('15:00')
    await userEvent.click(canvas.getByRole('button', { name: 'Start' }))
    // The choice is stored with the clock, so it survives a reload; the switch disappears once started.
    await expect(canvas.getByTestId('state')).toHaveTextContent('timer/900')
    await expect(canvas.queryByRole('radiogroup')).toBeNull()
    await expect(canvas.getByText('Časovač', { selector: 'p' })).toBeVisible()
  },
}

export const WorkoutPaused: Story = {
  args: { disabled: true },
  render: withClock({ accumulatedMs: 0, runningSince: null }),
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('Trénink je pozastavený.')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Start' })).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Přeskočit cvik' }))
    await expect(args.onSkip).toHaveBeenCalledOnce()
  },
}
