import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutSelectionRow from './WorkoutSelectionRow.vue'

const meta = {
  title: 'Workout/WorkoutSelectionRow',
  component: WorkoutSelectionRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=343-58' },
  },
  args: { name: 'Dřep', description: 'Nohy · vlastní váha' },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutSelectionRow>

export default meta
type Story = StoryObj<typeof meta>

export const Selected: Story = {
  args: { selected: true },
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector<HTMLElement>('.workout-selection-row')!
    await expect(row.getBoundingClientRect().height).toBe(64)
    await expect(getComputedStyle(row).borderBottomColor).toBe('rgb(224, 229, 240)')
    await expect(canvas.getByText('Dřep')).toBeVisible()
    await expect(getComputedStyle(canvas.getByText('Nohy · vlastní váha')).color).toBe('rgb(99, 105, 121)')

    const toggle = canvas.getByRole('button', { name: 'Vybrat cvik Dřep' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(toggle.getBoundingClientRect().width).toBe(44)
    await expect(getComputedStyle(toggle).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(getComputedStyle(toggle).color).toBe('rgb(1, 103, 238)')
    await expect(toggle.querySelector('[data-icon="check"]')).toBeInTheDocument()
  },
}

export const NotSelected: Story = {
  args: { selected: false },
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('button', { name: 'Vybrat cvik Dřep' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle.querySelector('[data-icon="plus"]')).toBeInTheDocument()
  },
}

export const ToggleSelection: Story = {
  args: { 'onUpdate:selected': fn() },
  render: (args) => ({
    components: { WorkoutSelectionRow },
    setup: () => ({ args, selected: ref(true) }),
    template: '<WorkoutSelectionRow v-bind="args" v-model:selected="selected" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const toggle = canvas.getByRole('button', { name: 'Vybrat cvik Dřep' })
    await userEvent.click(toggle)
    await expect(args['onUpdate:selected']).toHaveBeenLastCalledWith(false)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')

    toggle.focus()
    await userEvent.keyboard(' ')
    await expect(args['onUpdate:selected']).toHaveBeenLastCalledWith(true)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  },
}
