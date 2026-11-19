import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import ShopOrderField from './ShopOrderField.vue'

const meta = {
  title: 'Shop/ShopOrderField',
  component: ShopOrderField,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=302-57' },
    backgrounds: { value: 'surface' },
  },
  args: { label: 'E-mail', modelValue: 'jana@example.com', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ShopOrderField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole('textbox', { name: 'E-mail' })
    await expect(input).toHaveValue('jana@example.com')
    await expect(input).toHaveAttribute('type', 'email')
    await expect(input).toHaveAttribute('autocomplete', 'email')

    const field = canvasElement.querySelector<HTMLElement>('.shop-order-field')!
    const rect = field.getBoundingClientRect()
    await expect(rect.width).toBe(361)
    await expect(rect.height).toBe(54)
    await expect(getComputedStyle(field).backgroundColor).toBe('rgb(255, 255, 255)')

    const label = canvas.getByText('E-mail')
    await expect(label.getBoundingClientRect().left - rect.left).toBe(12)
    await expect(label.getBoundingClientRect().top - rect.top).toBe(6)
    await expect(getComputedStyle(label).color).toBe('rgb(99, 105, 121)')
    await expect(getComputedStyle(label).fontWeight).toBe('600')
    await expect(input.getBoundingClientRect().top - rect.top).toBeCloseTo(25, 0)
    await expect(getComputedStyle(input).color).toBe('rgb(26, 26, 26)')
    await expect(getComputedStyle(input).fontSize).toBe('14px')
  },
}

export const Typing: Story = {
  args: { modelValue: '' },
  render: (args) => ({
    components: { ShopOrderField },
    setup: () => ({ args, email: ref('') }),
    template: `
      <ShopOrderField v-bind="args" v-model="email" />
      <output data-testid="email">{{ email }}</output>`,
  }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    // Clicking the padding of the field (outside label and input) focuses the input too.
    canvasElement.querySelector<HTMLElement>('.shop-order-field')!.click()
    const input = canvas.getByRole('textbox', { name: 'E-mail' })
    await expect(input).toHaveFocus()
    await userEvent.type(input, 'petr@example.cz')
    await expect(canvas.getByTestId('email')).toHaveTextContent('petr@example.cz')
  },
}

export const Phone: Story = {
  args: { label: 'Telefon', type: 'tel', autocomplete: 'tel', modelValue: '', placeholder: '+420 123 456 789' },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Telefon' })
    await expect(input).toHaveAttribute('type', 'tel')
    await expect(input).toHaveAttribute('placeholder', '+420 123 456 789')
  },
}

export const Readonly: Story = {
  args: { readonly: true },
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('textbox', { name: 'E-mail' })
    await userEvent.type(input, 'x')
    await expect(input).toHaveValue('jana@example.com')
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}
