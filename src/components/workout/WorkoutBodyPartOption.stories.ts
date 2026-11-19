import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import WorkoutBodyPartOption from './WorkoutBodyPartOption.vue'

const meta = {
  title: 'Workout/WorkoutBodyPartOption',
  component: WorkoutBodyPartOption,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=343-159' },
  },
  args: { label: 'Všechny partie', onSelect: fn() },
  decorators: [() => ({ template: '<div role="listbox" aria-label="Partie" style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutBodyPartOption>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const option = canvas.getByRole('option', { name: 'Všechny partie' })
    await expect(option).toHaveAttribute('aria-selected', 'false')
    await expect(option.getBoundingClientRect().height).toBe(44)
    await expect(getComputedStyle(option).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(option).color).toBe('rgb(26, 26, 26)')
    await expect(getComputedStyle(option).fontSize).toBe('14px')

    const divider = getComputedStyle(option, '::after')
    await expect(divider.backgroundColor).toBe('rgb(224, 229, 240)')
    await expect(divider.left).toBe('16px')
    await expect(divider.right).toBe('16px')

    await userEvent.click(option)
    await expect(args.onSelect).toHaveBeenCalledOnce()
  },
}

export const Selected: Story = {
  args: { label: 'Nohy', selected: true },
  play: async ({ canvas, userEvent, args }) => {
    const option = canvas.getByRole('option', { name: 'Nohy' })
    await expect(option).toHaveAttribute('aria-selected', 'true')
    option.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onSelect).toHaveBeenCalledOnce()
  },
}
