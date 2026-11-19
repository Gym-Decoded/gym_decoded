import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutRecoveryLength from './WorkoutRecoveryLength.vue'

const meta = {
  title: 'Workout/WorkoutRecoveryLength',
  component: WorkoutRecoveryLength,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=350-46' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutRecoveryLength>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { modelValue: 3 },
  play: async ({ canvas, canvasElement }) => {
    const group = canvas.getByRole('group', { name: 'Délka odpočtu' })
    await expect(group.getBoundingClientRect().height).toBe(108)
    await expect(getComputedStyle(group).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(canvas.getByText('Délka odpočtu')).color).toBe('rgb(25, 74, 138)')

    const value = canvasElement.querySelector('output')!
    await expect(value).toHaveTextContent('3 dny')
    await expect(getComputedStyle(value).fontSize).toBe('24px')

    const minus = canvas.getByRole('button', { name: 'Odebrat den' })
    const plus = canvas.getByRole('button', { name: 'Přidat den' })
    await expect(minus).toHaveTextContent('−')
    await expect(plus).toHaveTextContent('+')
    await expect(minus.getBoundingClientRect().width).toBe(44)
    await expect(getComputedStyle(plus).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(plus.getBoundingClientRect().right - group.getBoundingClientRect().right).toBe(-16)
  },
}

export const ChangeLength: Story = {
  args: { max: 6 },
  render: (args) => ({
    components: { WorkoutRecoveryLength },
    setup: () => ({ args, days: ref(3) }),
    template: '<WorkoutRecoveryLength v-bind="args" v-model="days" />',
  }),
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const value = canvasElement.querySelector('output')!
    const minus = canvas.getByRole('button', { name: 'Odebrat den' })
    const plus = canvas.getByRole('button', { name: 'Přidat den' })

    await userEvent.click(plus)
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(4)
    await expect(value).toHaveTextContent('4 dny')
    await userEvent.click(plus)
    await expect(value).toHaveTextContent('5 dní')
    await userEvent.click(plus)
    await expect(value).toHaveTextContent('6 dní')
    await expect(plus).toBeDisabled()

    for (let i = 0; i < 5; i++) await userEvent.click(minus)
    await expect(value).toHaveTextContent('1 den')
    await expect(minus).toBeDisabled()
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(1)
  },
}
