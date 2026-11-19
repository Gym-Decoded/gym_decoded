import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import FoodSelectorRow from './FoodSelectorRow.vue'

const meta = {
  title: 'Logging/FoodSelectorRow',
  component: FoodSelectorRow,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=33-480' },
  },
  args: {
    foodName: 'Řecký jogurt',
    portionAndEnergy: '150 g · 146 kcal',
    'onUpdate:selected': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 329px; background: var(--color-white)"><story /></div>' })],
} satisfies Meta<typeof FoodSelectorRow>

export default meta
type Story = StoryObj<typeof meta>

export const Unselected: Story = {
  name: 'Selected=false',
  args: { selected: false },
  play: async ({ canvas, userEvent, args }) => {
    const row = canvas.getByRole('button', { name: /Řecký jogurt/ })
    await expect(row).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.getByText('150 g · 146 kcal')).toBeVisible()
    await expect(row.querySelector('.food-selector-row__add')).toHaveTextContent('＋')
    await expect(row.querySelector('[data-icon="check"]')).toBeNull()
    await expect(getComputedStyle(row).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    const add = row.querySelector('.food-selector-row__add') as HTMLElement
    await expect(getComputedStyle(add).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(getComputedStyle(add).color).toBe('rgb(25, 74, 138)')
    await userEvent.click(row)
    await expect(args['onUpdate:selected']).toHaveBeenCalledWith(true)
  },
}

export const Selected: Story = {
  name: 'Selected=true',
  args: { selected: true },
  play: async ({ canvas, userEvent, args }) => {
    const row = canvas.getByRole('button', { name: /Řecký jogurt/ })
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(row).toHaveClass('food-selector-row--selected')
    await expect(getComputedStyle(row).backgroundColor).toBe('rgb(237, 240, 247)')
    const check = row.querySelector('.food-selector-row__check') as HTMLElement
    const checkIcon = check.querySelector<HTMLElement>('[data-icon="check"]')!
    await expect(checkIcon).toBeInTheDocument()
    await expect(checkIcon.getBoundingClientRect().width).toBe(24)
    await expect(checkIcon.getBoundingClientRect().height).toBe(22)
    await expect(check.getBoundingClientRect().width).toBe(40)
    await expect(check.getBoundingClientRect().height).toBe(38)
    await expect(getComputedStyle(check).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(check).color).toBe('rgb(255, 255, 255)')
    await expect(row.querySelector('.food-selector-row__add')).toBeNull()
    await userEvent.click(row)
    await expect(args['onUpdate:selected']).toHaveBeenCalledWith(false)
  },
}

export const CustomText: Story = {
  args: { selected: false, foodName: 'Celozrnný chléb', portionAndEnergy: '1 krajíc · 50 g · 118 kcal' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /Celozrnný chléb/ })).toBeInTheDocument()
    await expect(canvas.getByText('1 krajíc · 50 g · 118 kcal')).toBeVisible()
  },
}

export const ToggleWithVModel: Story = {
  render: (args) => ({
    components: { FoodSelectorRow },
    setup: () => ({ args, selected: ref(false) }),
    template: `
      <FoodSelectorRow v-bind="args" v-model:selected="selected" />
      <output data-testid="state">{{ selected }}</output>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    const row = canvas.getByRole('button', { name: /Řecký jogurt/ })
    await userEvent.click(row)
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByTestId('state')).toHaveTextContent('true')
    await expect(row.querySelector('[data-icon="check"]')).toBeInTheDocument()

    // Keyboard toggle via Space.
    row.focus()
    await userEvent.keyboard(' ')
    await expect(row).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.getByTestId('state')).toHaveTextContent('false')
  },
}
