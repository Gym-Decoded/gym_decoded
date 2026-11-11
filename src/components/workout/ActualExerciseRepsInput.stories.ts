import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import ActualExerciseRepsInput from './ActualExerciseRepsInput.vue'

const meta = {
  title: 'Workout/ActualExerciseRepsInput',
  component: ActualExerciseRepsInput,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=102-397' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { onOpenPicker: fn(), 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof ActualExerciseRepsInput>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const input = canvas.getByLabelText('Provedená opakování')
    await expect(input).toHaveValue(null)
    await expect(input).toHaveAttribute('placeholder', '—')
    await expect(input).toHaveAttribute('inputmode', 'numeric')
    await expect(input).toHaveAccessibleDescription('opak.')

    const field = canvasElement.querySelector<HTMLElement>('.actual-exercise-reps-input__field')!
    await expect(getComputedStyle(field).borderTopColor).toBe('rgb(1, 103, 238)')

    const picker = canvas.getByRole('button', { name: 'Vybrat počet opakování' })
    await expect(picker.querySelector('[data-icon="arrow-sm"]')).toBeInTheDocument()
    await userEvent.click(picker)
    await expect(args.onOpenPicker).toHaveBeenCalledOnce()
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}

export const WithValue: Story = {
  args: { modelValue: 10 },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Provedená opakování')).toHaveValue(10)
  },
}

export const Editing: Story = {
  render: (args) => ({
    components: { ActualExerciseRepsInput },
    setup: () => ({ args, reps: ref<number | null>(null) }),
    template: '<ActualExerciseRepsInput v-bind="args" v-model="reps" /><output data-testid="model">{{ reps }}</output>',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText('Provedená opakování')
    await userEvent.click(canvas.getByText('opak.'))
    await expect(input).toHaveFocus()
    await userEvent.type(input, '12')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(12)
    await expect(canvas.getByTestId('model')).toHaveTextContent('12')

    await userEvent.clear(input)
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(null)
  },
}

export const KeyboardPicker: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await expect(canvas.getByLabelText('Provedená opakování')).toHaveFocus()
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Vybrat počet opakování' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onOpenPicker).toHaveBeenCalledOnce()
  },
}
