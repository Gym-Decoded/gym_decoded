import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import SettingsInputField from './SettingsInputField.vue'

const meta = {
  title: 'Settings/SettingsInputField',
  component: SettingsInputField,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=234-2763' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { label: 'E-mail', modelValue: 'tomas@example.cz', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof SettingsInputField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { type: 'email' },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const input = canvas.getByLabelText('E-mail')
    await expect(input).toHaveValue('tomas@example.cz')
    await expect(input).toHaveAttribute('type', 'email')
    await expect(getComputedStyle(input).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(input).color).toBe('rgb(28, 63, 109)')
    await expect(input.getBoundingClientRect().height).toBe(48)
    await expect(getComputedStyle(canvas.getByText('E-mail')).color).toBe('rgb(99, 105, 121)')
    await expect(canvasElement.querySelector<HTMLElement>('.settings-input-field')!.getBoundingClientRect().height).toBeCloseTo(73, 0)
    await userEvent.type(input, 'x')
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('tomas@example.czx')
  },
}

export const TwoWayBinding: Story = {
  render: (args) => ({
    components: { SettingsInputField },
    setup: () => {
      const name = ref('Tomáš')
      return { args, name }
    },
    template: `
      <div>
        <SettingsInputField v-bind="args" v-model="name" label="Jméno" autocomplete="given-name" />
        <p data-testid="value" style="margin-top: 8px">{{ name }}</p>
      </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Jméno' })
    await expect(input).toHaveAttribute('autocomplete', 'given-name')
    await userEvent.clear(input)
    await userEvent.type(input, 'Jakub')
    await expect(canvas.getByTestId('value')).toHaveTextContent('Jakub')
  },
}

export const Placeholder: Story = {
  args: { label: 'Telefon', type: 'tel', modelValue: '', placeholder: '+420 123 456 789' },
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Telefon')
    await expect(input).toHaveValue('')
    await expect(input).toHaveAttribute('placeholder', '+420 123 456 789')
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText('E-mail')
    await expect(input).toBeDisabled()
    await userEvent.type(input, 'x')
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}
