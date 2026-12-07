import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import LoggingMealPicker from './LoggingMealPicker.vue'
import type { MealType } from '../../lib/nutrition'

const WHITE = 'rgb(255, 255, 255)'
const PRIMARY = 'rgb(1, 103, 238)'

const meta = {
  title: 'Logging/LoggingMealPicker',
  component: LoggingMealPicker,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=58-1163' },
  },
  argTypes: {
    modelValue: { control: 'inline-radio', options: [null, 'breakfast', 'lunch', 'dinner'] },
  },
  args: { 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px; background: var(--color-neutral-100)"><story /></div>' })],
} satisfies Meta<typeof LoggingMealPicker>

export default meta
type Story = StoryObj<typeof meta>

export const None: Story = {
  name: 'Selected=None',
  args: { modelValue: null },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText('Část dne *')).toBeVisible()
    await expect(canvas.getByRole('group', { name: 'Část dne *' })).toHaveAccessibleDescription('Nejdřív vyber část dne.')
    for (const name of ['Snídaně', 'Oběd', 'Večeře', 'Svačiny']) {
      const button = canvas.getByRole('button', { name })
      await expect(button).toHaveAttribute('aria-pressed', 'false')
      await expect(getComputedStyle(button).backgroundColor).toBe(WHITE)
      await expect(getComputedStyle(button).color).toBe('rgb(99, 105, 121)')
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Večeře' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('dinner')
  },
}

const selectedPlay =
  (label: string): Story['play'] =>
  async ({ canvas }) => {
    const selected = canvas.getByRole('button', { name: label })
    await expect(selected).toHaveAttribute('aria-pressed', 'true')
    await expect(getComputedStyle(selected).backgroundColor).toBe(PRIMARY)
    await expect(getComputedStyle(selected).color).toBe(WHITE)
    const others = canvas.getAllByRole('button').filter((button) => button !== selected)
    await expect(others).toHaveLength(3)
    for (const button of others) {
      await expect(button).toHaveAttribute('aria-pressed', 'false')
      await expect(getComputedStyle(button).backgroundColor).toBe(WHITE)
    }
    await expect(canvas.getByText('Část dne je vybraná.')).toBeVisible()
  }

export const Snidane: Story = {
  name: 'Selected=Snídaně',
  args: { modelValue: 'breakfast' },
  play: selectedPlay('Snídaně'),
}

export const Obed: Story = {
  name: 'Selected=Oběd',
  args: { modelValue: 'lunch' },
  play: selectedPlay('Oběd'),
}

export const Vecere: Story = {
  name: 'Selected=Večeře',
  args: { modelValue: 'dinner' },
  play: selectedPlay('Večeře'),
}

export const SelectWithVModel: Story = {
  render: (args) => ({
    components: { LoggingMealPicker },
    setup: () => ({ args, meal: ref<MealType | null>(null) }),
    template: `
      <LoggingMealPicker v-bind="args" v-model="meal" />
      <output data-testid="meal">{{ meal ?? 'none' }}</output>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Nejdřív vyber část dne.')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Oběd' }))
    await expect(canvas.getByTestId('meal')).toHaveTextContent('lunch')
    await expect(canvas.getByRole('button', { name: 'Oběd' })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByText('Část dne je vybraná.')).toBeVisible()

    // Keyboard selection moves the choice.
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Večeře' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('meal')).toHaveTextContent('dinner')
    await expect(canvas.getByRole('button', { name: 'Oběd' })).toHaveAttribute('aria-pressed', 'false')
  },
}
