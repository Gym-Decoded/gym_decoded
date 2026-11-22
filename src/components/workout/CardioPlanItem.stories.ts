import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import CardioPlanItem from './CardioPlanItem.vue'
import type { CardioTargetsValue } from './cardio'

const empty = (): CardioTargetsValue => ({
  cardio_mode: 'stopwatch',
  target_duration_seconds: null,
  target_speed_kmh: null,
  target_incline_pct: null,
  target_level: null,
})

const meta = {
  title: 'Workout/CardioPlanItem',
  component: CardioPlanItem,
  tags: ['autodocs'],
  globals: { backgrounds: { value: 'surface' } },
  args: { name: 'Běžecký pás', targets: empty(), onRemove: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CardioPlanItem>

export default meta
type Story = StoryObj<typeof meta>

export const Editable: Story = {
  render: (args) => ({
    components: { CardioPlanItem },
    setup: () => ({ args, targets: ref(empty()), invalid: ref(false) }),
    template: `
      <CardioPlanItem v-bind="args" v-model:targets="targets" v-model:invalid="invalid" />
      <output data-testid="model">{{ JSON.stringify(targets) }}</output>
      <output data-testid="invalid">{{ invalid }}</output>
    `,
  }),
  play: async ({ canvas, userEvent, args }) => {
    const model = () => JSON.parse(canvas.getByTestId('model').textContent!) as CardioTargetsValue
    await expect(canvas.getByRole('radio', { name: 'Stopky' })).toHaveAttribute('aria-checked', 'true')
    await expect(canvas.getByLabelText('Doba')).toHaveValue('')

    // Everything is optional, even the timer length (it can be set when the exercise starts).
    await userEvent.click(canvas.getByRole('radio', { name: 'Časovač' }))
    await expect(model().cardio_mode).toBe('timer')
    await expect(canvas.getByTestId('invalid')).toHaveTextContent('false')

    await userEvent.type(canvas.getByLabelText('Doba'), '20')
    await userEvent.type(canvas.getByLabelText('Rychlost'), '6,5')
    await userEvent.type(canvas.getByLabelText('Sklon'), '50')
    await expect(canvas.getByText('Zadej 0–40 %.')).toBeVisible()
    // An out-of-range value is not written; the model keeps the last valid one and the form is invalid.
    await expect(model()).toMatchObject({ target_duration_seconds: 1200, target_speed_kmh: 6.5, target_incline_pct: 5 })
    await expect(canvas.getByTestId('invalid')).toHaveTextContent('true')

    await userEvent.clear(canvas.getByLabelText('Sklon'))
    await userEvent.type(canvas.getByLabelText('Sklon'), '4')
    await userEvent.type(canvas.getByLabelText('Úroveň / odpor'), '8')
    await expect(model()).toMatchObject({ target_incline_pct: 4, target_level: 8 })
    await expect(canvas.getByTestId('invalid')).toHaveTextContent('false')

    await userEvent.click(canvas.getByRole('button', { name: 'Odebrat cvik Běžecký pás' }))
    await expect(args.onRemove).toHaveBeenCalledOnce()
  },
}

export const Readonly: Story = {
  args: {
    readonly: true,
    targets: { cardio_mode: 'timer', target_duration_seconds: 1200, target_speed_kmh: 6, target_incline_pct: 5, target_level: 8 },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Časovač 20 min · 6 km/h · sklon 5 % · úroveň 8')).toBeVisible()
    await expect(canvas.queryByRole('textbox')).toBeNull()
    await expect(canvas.queryByRole('button')).toBeNull()
  },
}
