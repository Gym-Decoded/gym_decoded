import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import ExerciseLoadInput from './ExerciseLoadInput.vue'

const meta = {
  title: 'Workout/ExerciseLoadInput',
  component: ExerciseLoadInput,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=85-1369' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof ExerciseLoadInput>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { modelValue: 20 },
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByLabelText('Použitá váha')
    await expect(input).toHaveValue(20)
    await expect(input).toHaveAttribute('type', 'number')
    await expect(input).toHaveAttribute('inputmode', 'decimal')
    await expect(input).toHaveAccessibleDescription('kg')

    const field = canvasElement.querySelector<HTMLElement>('.exercise-load-input__field')!
    await expect(getComputedStyle(field).borderTopColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(field).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(canvas.getByText('kg')).color).toBe('rgb(118, 129, 152)')
  },
}

export const Editing: Story = {
  render: (args) => ({
    components: { ExerciseLoadInput },
    setup: () => ({ args, weight: ref<number | null>(20) }),
    template: '<ExerciseLoadInput v-bind="args" v-model="weight" /><output data-testid="model">{{ weight }}</output>',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText('Použitá váha')
    await userEvent.clear(input)
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(null)
    await expect(canvas.getByTestId('model')).toHaveTextContent('')

    await userEvent.type(input, '22.5')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(22.5)
    await expect(canvas.getByTestId('model')).toHaveTextContent('22.5')
  },
}

export const ClickFieldFocusesInput: Story = {
  args: { modelValue: 40 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('kg'))
    await expect(canvas.getByLabelText('Použitá váha')).toHaveFocus()
  },
}
