import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import CustomWorkoutCountInput from './CustomWorkoutCountInput.vue'

const meta = {
  title: 'Workout/CustomWorkoutCountInput',
  component: CustomWorkoutCountInput,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=92-1422' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { onApply: fn(), 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CustomWorkoutCountInput>

export default meta
type Story = StoryObj<typeof meta>

const withModel = (initial: number | null = null): Story['render'] => (args) => ({
  components: { CustomWorkoutCountInput },
  setup: () => ({ args, count: ref<number | null>(initial) }),
  template: '<CustomWorkoutCountInput v-bind="args" v-model="count" /><output data-testid="model">{{ count }}</output>',
})

export const Default: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Vlastní hodnota')
    await expect(input).toHaveValue('')
    await expect(input).toHaveAttribute('placeholder', 'Zadej vlastní počet')
    await expect(getComputedStyle(input).borderTopColor).toBe('rgb(1, 103, 238)')
    await expect(canvas.queryByRole('group', { name: 'Číselná klávesnice' })).toBeNull()

    const apply = canvas.getByRole('button', { name: 'Použít vlastní hodnotu' })
    await expect(apply).toBeDisabled()
    await expect(getComputedStyle(apply).backgroundColor).toBe('rgb(1, 103, 238)')
  },
}

export const KeypadOpen: Story = {
  args: { keypadOpen: true, modelValue: 12 },
  play: async ({ canvas }) => {
    const keypad = canvas.getByRole('group', { name: 'Číselná klávesnice' })
    await expect(keypad.querySelectorAll('button')).toHaveLength(12)
    await expect(canvas.getByLabelText('Vlastní hodnota')).toHaveValue('12')
    await expect(canvas.getByRole('button', { name: 'Použít vlastní hodnotu' })).toBeEnabled()
    await expect(getComputedStyle(canvas.getByRole('button', { name: '5' })).backgroundColor).toBe('rgb(255, 255, 255)')
  },
}

export const KeypadEntry: Story = {
  render: withModel(),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText('Vlastní hodnota')
    await userEvent.click(input)
    const keypad = canvas.getByRole('group', { name: 'Číselná klávesnice' })
    await expect(keypad).toBeVisible()
    await expect(input).toHaveAttribute('inputmode', 'none')

    await userEvent.click(canvas.getByRole('button', { name: '1' }))
    await userEvent.click(canvas.getByRole('button', { name: '2' }))
    await expect(input).toHaveValue('12')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(12)

    await userEvent.click(canvas.getByRole('button', { name: 'Smazat' }))
    await expect(input).toHaveValue('')
    await expect(canvas.getByTestId('model')).toHaveTextContent('')
    await expect(canvas.getByRole('button', { name: 'Použít vlastní hodnotu' })).toBeDisabled()

    await userEvent.click(canvas.getByRole('button', { name: '8' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Použít vlastní hodnotu' }))
    await expect(args.onApply).toHaveBeenCalledOnce()
    await expect(args.onApply).toHaveBeenCalledWith(8)
    await expect(canvas.queryByRole('group', { name: 'Číselná klávesnice' })).toBeNull()
  },
}

export const HideKeypad: Story = {
  args: { keypadOpen: true, 'onUpdate:keypadOpen': fn() },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Skrýt klávesnici' }))
    await expect(args['onUpdate:keypadOpen']).toHaveBeenLastCalledWith(false)
  },
}

export const KeyboardEntry: Story = {
  render: withModel(),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText('Vlastní hodnota')
    await userEvent.type(input, 'a1b5')
    await expect(input).toHaveValue('15')
    await expect(canvas.getByTestId('model')).toHaveTextContent('15')
    await userEvent.keyboard('{Enter}')
    await expect(args.onApply).toHaveBeenCalledOnce()
    await expect(args.onApply).toHaveBeenCalledWith(15)
  },
}

export const RequiresPositiveInteger: Story = {
  render: withModel(),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText('Vlastní hodnota')
    await userEvent.type(input, '0')
    await expect(canvas.getByRole('button', { name: 'Použít vlastní hodnotu' })).toBeDisabled()
    await userEvent.keyboard('{Enter}')
    await expect(args.onApply).not.toHaveBeenCalled()

    await userEvent.type(input, '1234')
    await expect(input).toHaveValue('012')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(12)
  },
}
