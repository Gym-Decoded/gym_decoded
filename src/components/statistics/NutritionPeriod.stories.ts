import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import NutritionPeriod from './NutritionPeriod.vue'

const meta = {
  title: 'Statistics/NutritionPeriod',
  component: NutritionPeriod,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=148-1728' },
  },
  argTypes: {
    modelValue: { control: 'inline-radio', options: ['day', 'week'] },
  },
  args: { modelValue: 'day', presentation: 'tabs', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof NutritionPeriod>

export default meta
type Story = StoryObj<typeof meta>

/** Active=Den */
export const Day: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('tablist', { name: 'Období' })).toBeInTheDocument()
    const day = canvas.getByRole('tab', { name: 'Den' })
    const week = canvas.getByRole('tab', { name: 'Týden' })
    await expect(day).toHaveAttribute('aria-selected', 'true')
    await expect(week).toHaveAttribute('aria-selected', 'false')
    await expect(getComputedStyle(day).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(getComputedStyle(day).color).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(week).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(week).color).toBe('rgb(118, 129, 152)')
    await expect(getComputedStyle(week).borderRadius).toBe('12px')
    await expect(day.getBoundingClientRect().height).toBe(40)

    await userEvent.click(week)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('week')
  },
}

/** Active=Týden */
export const Week: Story = {
  args: { modelValue: 'week' },
  play: async ({ canvas }) => {
    const week = canvas.getByRole('tab', { name: 'Týden' })
    await expect(week).toHaveAttribute('aria-selected', 'true')
    await expect(week).toHaveAttribute('tabindex', '0')
    await expect(getComputedStyle(week).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(canvas.getByRole('tab', { name: 'Den' })).toHaveAttribute('tabindex', '-1')
  },
}

export const MobileDropdown: Story = {
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=462-5583' },
  },
  args: { presentation: 'dropdown' },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'Období: Den' })
    await userEvent.click(trigger)
    await expect(canvas.getByRole('menuitemradio', { name: 'Den' })).toHaveFocus()
    await userEvent.click(canvas.getByRole('menuitemradio', { name: 'Týden' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('week')
    await expect(trigger).toHaveFocus()
  },
}

export const Interactive: Story = {
  render: (args) => ({
    components: { NutritionPeriod },
    setup() {
      const period = ref(args.modelValue)
      return { args, period }
    },
    template: '<NutritionPeriod v-bind="args" v-model="period" /><p data-testid="period">{{ period }}</p>',
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('tab', { name: 'Týden' }))
    await expect(canvas.getByTestId('period')).toHaveTextContent('week')
    await expect(canvas.getByRole('tab', { name: 'Týden' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{ArrowLeft}')
    const day = canvas.getByRole('tab', { name: 'Den' })
    await expect(canvas.getByTestId('period')).toHaveTextContent('day')
    await waitFor(() => expect(day).toHaveFocus())
  },
}
