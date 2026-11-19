import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutBodyPartFilter from './WorkoutBodyPartFilter.vue'

const meta = {
  title: 'Workout/WorkoutBodyPartFilter',
  component: WorkoutBodyPartFilter,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=343-162' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { 'onUpdate:modelValue': fn(), 'onUpdate:open': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutBodyPartFilter>

export default meta
type Story = StoryObj<typeof meta>

const interactive: Story['render'] = (args) => ({
  components: { WorkoutBodyPartFilter },
  setup: () => ({ args, part: ref('Všechny partie'), open: ref(false) }),
  template: `
    <WorkoutBodyPartFilter v-bind="args" v-model="part" v-model:open="open" />
    <output data-testid="model">{{ part }}</output>
  `,
})

/** Open menu as drawn in Figma. */
export const Open: Story = {
  args: { open: true, modelValue: 'Všechny partie' },
  play: async ({ canvas, canvasElement }) => {
    const filter = canvasElement.querySelector<HTMLElement>('.workout-body-part-filter')!
    await expect(filter.getBoundingClientRect().height).toBe(233)
    await expect(getComputedStyle(filter).borderTopLeftRadius).toBe('8px')

    const trigger = canvas.getByRole('button', { name: 'Partie Všechny partie' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox')
    await expect(trigger.getBoundingClientRect().height).toBe(57)
    await expect(getComputedStyle(canvas.getByText('Partie')).color).toBe('rgb(25, 74, 138)')
    await expect(trigger.querySelector('[data-icon="arrow-sm"]')).toBeInTheDocument()

    const listbox = canvas.getByRole('listbox', { name: 'Partie' })
    await expect(trigger).toHaveAttribute('aria-controls', listbox.id)
    const options = canvas.getAllByRole('option')
    await expect(options.map((option) => option.textContent?.trim())).toEqual([
      'Všechny partie',
      'Nohy',
      'Hrudník',
      'Záda',
    ])
    await expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await expect(options[1]).toHaveAttribute('aria-selected', 'false')
  },
}

export const Closed: Story = {
  args: { open: false, modelValue: 'Záda' },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Partie Záda' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).not.toHaveAttribute('aria-controls')
    await expect(canvas.queryByRole('listbox')).toBeNull()
  },
}

export const WithCustomExercises: Story = {
  args: { open: true, options: ['Všechny partie', 'Nohy', 'Hrudník', 'Záda', 'Vlastní cvik'] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('option')).toHaveLength(5)
    await expect(canvas.getByRole('option', { name: 'Vlastní cvik' })).toBeVisible()
  },
}

export const SelectWithPointer: Story = {
  render: interactive,
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Partie Všechny partie' }))
    await expect(args['onUpdate:open']).toHaveBeenLastCalledWith(true)
    await userEvent.click(canvas.getByRole('option', { name: 'Hrudník' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('Hrudník')
    await expect(args['onUpdate:open']).toHaveBeenLastCalledWith(false)
    await expect(canvas.queryByRole('listbox')).toBeNull()
    await expect(canvas.getByTestId('model')).toHaveTextContent('Hrudník')
    await expect(canvas.getByRole('button', { name: 'Partie Hrudník' })).toHaveFocus()
  },
}

export const SelectWithKeyboard: Story = {
  render: interactive,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab()
    const trigger = canvas.getByRole('button', { name: 'Partie Všechny partie' })
    await expect(trigger).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('option', { name: 'Všechny partie' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await expect(canvas.getByRole('option', { name: 'Hrudník' })).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    await expect(canvas.getByRole('option', { name: 'Nohy' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('model')).toHaveTextContent('Nohy')
    await expect(canvas.getByRole('button', { name: 'Partie Nohy' })).toHaveFocus()

    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('option', { name: 'Nohy' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.queryByRole('listbox')).toBeNull()
    await expect(canvas.getByTestId('model')).toHaveTextContent('Nohy')
    await expect(canvas.getByRole('button', { name: 'Partie Nohy' })).toHaveFocus()
  },
}
