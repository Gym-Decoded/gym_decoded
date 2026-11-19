import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import WeightLog from './WeightLog.vue'

const meta = {
  title: 'Logging/WeightLog',
  component: WeightLog,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=53-845' },
  },
  // The Figma prototype only steps between 72,3 and 72,5 kg.
  args: {
    modelValue: 72.3,
    saved: false,
    min: 72.3,
    max: 72.5,
    'onUpdate:modelValue': fn(),
    'onUpdate:saved': fn(),
    onSave: fn(),
    onDone: fn(),
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WeightLog>

export default meta
type Story = StoryObj<typeof meta>

export const State723: Story = {
  name: 'State=72.3',
  args: { modelValue: 72.3 },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByText('Zapsat váhu')).toBeVisible()
    await expect(canvas.getByText('Dnes, 7. 11.')).toBeVisible()
    await expect(canvas.getByTestId('weight-value')).toHaveTextContent('72,3')
    await expect(canvas.getByText('Krok 0,1 kg')).toBeVisible()
    await expect(getComputedStyle(canvasElement.querySelector('.weight-log') as HTMLElement).backgroundColor).toBe(
      'rgb(248, 249, 252)',
    )
    const decrease = canvas.getByRole('button', { name: 'Snížit o 0,1 kg' })
    await expect(decrease).toBeDisabled()
    const save = canvas.getByRole('button', { name: 'Uložit váhu' })
    await expect(getComputedStyle(save).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(save).borderRadius).toBe('8px')
    await expect(getComputedStyle(decrease).borderRadius).toBe('16px')
    await userEvent.click(canvas.getByRole('button', { name: 'Zvýšit o 0,1 kg' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(72.4)
  },
}

export const State724: Story = {
  name: 'State=72.4',
  args: { modelValue: 72.4 },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByTestId('weight-value')).toHaveTextContent('72,4')
    await expect(canvas.getByRole('button', { name: 'Snížit o 0,1 kg' })).toBeEnabled()
    await expect(canvas.getByRole('button', { name: 'Zvýšit o 0,1 kg' })).toBeEnabled()
    await userEvent.click(canvas.getByRole('button', { name: 'Snížit o 0,1 kg' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(72.3)
    await userEvent.click(canvas.getByRole('button', { name: 'Uložit váhu' }))
    await expect(args.onSave).toHaveBeenCalledWith(72.4)
    await expect(args['onUpdate:saved']).toHaveBeenCalledWith(true)
  },
}

export const State725: Story = {
  name: 'State=72.5',
  args: { modelValue: 72.5 },
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId('weight-value')).toHaveTextContent('72,5')
    await expect(canvas.getByRole('button', { name: 'Zvýšit o 0,1 kg' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: 'Snížit o 0,1 kg' })).toBeEnabled()
  },
}

const savedPlay =
  (value: string): Story['play'] =>
  async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('Váha je zapsaná')).toBeVisible()
    await expect(canvas.getByTestId('weight-value')).toHaveTextContent(value)
    await expect(canvas.getByText(`${value} kg bylo přidáno do deníku.`)).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Uložit váhu' })).toBeNull()
    await expect(canvas.queryByText('Krok 0,1 kg')).toBeNull()
    const check = canvas.getByRole('img', { name: 'Uloženo' })
    await expect(check).toHaveAttribute('data-icon', 'check')
    await expect(getComputedStyle(check).backgroundColor).toBe('rgb(23, 212, 116)')
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Hotovo' })).borderRadius).toBe('8px')
    await userEvent.click(canvas.getByRole('button', { name: 'Hotovo' }))
    await expect(args.onDone).toHaveBeenCalledOnce()
  }

export const Saved: Story = {
  name: 'State=Saved',
  args: { modelValue: 72.4, saved: true },
  play: savedPlay('72,4'),
}

export const Saved723: Story = {
  name: 'State=Saved72.3',
  args: { modelValue: 72.3, saved: true },
  play: savedPlay('72,3'),
}

export const Saved725: Story = {
  name: 'State=Saved72.5',
  args: { modelValue: 72.5, saved: true },
  play: savedPlay('72,5'),
}

export const AdjustAndSave: Story = {
  args: { min: 0, max: 500 },
  render: (args) => ({
    components: { WeightLog },
    setup: () => ({ args, weight: ref(72.3), saved: ref(false) }),
    template: '<WeightLog v-bind="args" v-model="weight" v-model:saved="saved" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const increase = canvas.getByRole('button', { name: 'Zvýšit o 0,1 kg' })
    await userEvent.click(increase)
    await userEvent.click(increase)
    await expect(canvas.getByTestId('weight-value')).toHaveTextContent('72,5')
    await userEvent.click(canvas.getByRole('button', { name: 'Snížit o 0,1 kg' }))
    await expect(canvas.getByTestId('weight-value')).toHaveTextContent('72,4')

    await userEvent.click(canvas.getByRole('button', { name: 'Uložit váhu' }))
    await expect(args.onSave).toHaveBeenCalledWith(72.4)
    await expect(canvas.getByText('Váha je zapsaná')).toBeVisible()
    await expect(canvas.getByText('72,4 kg bylo přidáno do deníku.')).toBeVisible()
  },
}
