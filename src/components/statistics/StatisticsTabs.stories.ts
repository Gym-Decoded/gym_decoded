import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import StatisticsTabs from './StatisticsTabs.vue'

const meta = {
  title: 'Statistics/StatisticsTabs',
  component: StatisticsTabs,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=148-1669' },
  },
  argTypes: {
    modelValue: { control: 'inline-radio', options: ['weight', 'nutrition', 'exercises'] },
  },
  args: { modelValue: 'weight', presentation: 'tabs', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof StatisticsTabs>

export default meta
type Story = StoryObj<typeof meta>

const ACTIVE_BG = 'rgb(1, 103, 238)'
const MUTED = 'rgb(118, 129, 152)'
const WHITE = 'rgb(255, 255, 255)'

async function expectActive(tabs: HTMLElement[], activeIndex: number) {
  const tablist = tabs[0]!.parentElement!
  const indicator = getComputedStyle(tablist, '::before')
  const active = tabs[activeIndex]!
  const indicatorLeft = parseFloat(indicator.left) + new DOMMatrix(indicator.transform).m41
  await expect(indicator.backgroundColor).toBe(ACTIVE_BG)
  await expect(indicatorLeft).toBeCloseTo(active.offsetLeft, 0)
  await expect(parseFloat(indicator.width)).toBeCloseTo(active.offsetWidth, 0)

  for (const [i, tab] of tabs.entries()) {
    const active = i === activeIndex
    await expect(tab).toHaveAttribute('aria-selected', String(active))
    await expect(tab).toHaveAttribute('tabindex', active ? '0' : '-1')
    await expect(getComputedStyle(tab).color).toBe(active ? WHITE : MUTED)
  }
}

/** Active=Váha */
export const Weight: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const tablist = canvas.getByRole('tablist', { name: 'Statistiky' })
    await expect(getComputedStyle(tablist).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(tablist).borderRadius).toBe('16px')
    const tabs = canvas.getAllByRole('tab')
    await expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Váha', 'Strava', 'Cviky'])
    await expectActive(tabs, 0)
    await expect(canvasElement.querySelector('.statistics-tabs')!.getBoundingClientRect().height).toBe(44)

    await userEvent.click(canvas.getByRole('tab', { name: 'Cviky' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('exercises')
  },
}

/** Active=Strava */
export const Nutrition: Story = {
  args: { modelValue: 'nutrition' },
  play: async ({ canvas }) => {
    await expectActive(canvas.getAllByRole('tab'), 1)
  },
}

/** Active=Cviky */
export const Exercises: Story = {
  args: { modelValue: 'exercises' },
  play: async ({ canvas }) => {
    await expectActive(canvas.getAllByRole('tab'), 2)
  },
}

export const MobileDropdown: Story = {
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=462-5579' },
  },
  args: { modelValue: 'exercises', presentation: 'dropdown' },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'Statistiky: Cviky' })
    await expect(trigger.getBoundingClientRect().height).toBe(44)
    await userEvent.click(trigger)
    const menu = canvas.getByRole('menu', { name: 'Statistiky' })
    await waitFor(() => expect(menu.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom).toBe(4))
    const exercises = canvas.getByRole('menuitemradio', { name: 'Cviky' })
    await expect(exercises).toHaveAttribute('aria-checked', 'true')
    await expect(exercises.querySelector('[data-icon="check-sm"]')).toBeInTheDocument()
    await userEvent.keyboard('{Home}{Enter}')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('weight')
    await expect(trigger).toHaveFocus()
    await expect(canvas.queryByRole('menu')).not.toBeInTheDocument()
  },
}

export const KeyboardNavigation: Story = {
  render: (args) => ({
    components: { StatisticsTabs },
    setup() {
      const active = ref(args.modelValue)
      return { args, active }
    },
    template: '<StatisticsTabs v-bind="args" v-model="active" /><p data-testid="active">{{ active }}</p>',
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    const weight = canvas.getByRole('tab', { name: 'Váha' })
    await expect(weight).toHaveFocus()

    await userEvent.keyboard('{ArrowRight}')
    const nutrition = canvas.getByRole('tab', { name: 'Strava' })
    await expect(nutrition).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(nutrition).toHaveFocus())
    await expect(canvas.getByTestId('active')).toHaveTextContent('nutrition')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('nutrition')

    await userEvent.keyboard('{End}')
    await waitFor(() => expect(canvas.getByRole('tab', { name: 'Cviky' })).toHaveFocus())
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(weight).toHaveFocus())
    await expect(weight).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{ArrowLeft}')
    await expect(canvas.getByTestId('active')).toHaveTextContent('exercises')
    await userEvent.keyboard('{Home}')
    await expect(canvas.getByTestId('active')).toHaveTextContent('weight')

    await userEvent.click(nutrition)
    await expect(canvas.getByTestId('active')).toHaveTextContent('nutrition')
  },
}
