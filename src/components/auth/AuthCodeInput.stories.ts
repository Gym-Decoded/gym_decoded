import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect } from 'storybook/test'
import AuthCodeInput from './AuthCodeInput.vue'

const meta = {
  title: 'Auth/AuthCodeInput',
  component: AuthCodeInput,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=213-2142' },
  },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
  render: (args) => ({
    components: { AuthCodeInput },
    setup: () => ({ args, code: ref('') }),
    template: '<AuthCodeInput v-bind="args" v-model="code" /><output data-testid="code">[{{ code }}]</output>',
  }),
} satisfies Meta<typeof AuthCodeInput>

export default meta
type Story = StoryObj<typeof meta>

export const Entry: Story = {
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByLabelText('Číslice 1 z 6')
    await expect(first.getBoundingClientRect().height).toBe(56)
    await userEvent.click(first)
    await userEvent.paste('12 34 56')
    await expect(canvas.getByTestId('code')).toHaveTextContent('[123456]')
    await expect(canvas.getByLabelText('Číslice 6 z 6')).toHaveFocus()

    // Clearing a middle digit leaves the later digits where they are.
    await userEvent.click(canvas.getByLabelText('Číslice 3 z 6'))
    await userEvent.keyboard('{Backspace}')
    await expect(canvas.getByLabelText('Číslice 4 z 6')).toHaveValue('4')
    await expect(canvas.getByTestId('code')).toHaveTextContent('[12456]')
    await userEvent.keyboard('9')
    await expect(canvas.getByTestId('code')).toHaveTextContent('[129456]')
  },
}
