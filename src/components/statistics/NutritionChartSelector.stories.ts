import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import chevronDownUrl from '../../assets/statistics/chevron-down.svg'
import NutritionChartSelector from './NutritionChartSelector.vue'

const OPTIONS = ['Energie z makroživin', 'Kalorie', 'Protein', 'Sacharidy', 'Tuky']

const meta = {
  title: 'Statistics/NutritionChartSelector',
  component: NutritionChartSelector,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=151-1701' },
  },
  args: { modelValue: 'Energie z makroživin', options: OPTIONS, 'onUpdate:modelValue': fn(), 'onUpdate:open': fn() },
  decorators: [() => ({ template: '<div style="width: 329px; padding-bottom: 270px"><story /></div>' })],
} satisfies Meta<typeof NutritionChartSelector>

export default meta
type Story = StoryObj<typeof meta>

const withModel: Story['render'] = (args) => ({
  components: { NutritionChartSelector },
  setup() {
    const metric = ref(args.modelValue)
    return { args, metric }
  },
  template: '<NutritionChartSelector v-bind="args" v-model="metric" /><p data-testid="metric">{{ metric }}</p>',
})

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'Energie z makroživin' })
    await expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger.getBoundingClientRect().height).toBe(32)
    const label = canvasElement.querySelector('.statistics-dropdown__label') as HTMLElement
    await expect(getComputedStyle(label).color).toBe('rgb(26, 26, 26)')
    await expect(getComputedStyle(label).fontWeight).toBe('600')
    const chevron = trigger.querySelector('img') as HTMLImageElement
    await expect(chevron.getAttribute('src')).toBe(chevronDownUrl)
    await expect(chevron.getBoundingClientRect().width).toBe(20)
    await expect(canvas.queryByRole('menu')).toBeNull()

    await userEvent.click(trigger)
    await expect(args['onUpdate:open']).toHaveBeenCalledWith(true)
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getByRole('menu', { name: 'Metrika grafu' })).toBeInTheDocument()
  },
}

export const Open: Story = {
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=151-1932' },
  },
  args: { open: true },
  play: async ({ canvas }) => {
    const menu = canvas.getByRole('menu', { name: 'Metrika grafu' })
    await expect(getComputedStyle(menu).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(getComputedStyle(menu).borderRadius).toBe('8px')
    await expect(menu.getBoundingClientRect().height).toBe(236)
    const items = canvas.getAllByRole('menuitemradio')
    await expect(items.map((i) => i.textContent?.trim())).toEqual(OPTIONS)
    await expect(items[0]).toHaveAttribute('aria-checked', 'true')
    await expect(items[0]!.getBoundingClientRect().height).toBe(44)
    await waitFor(() => expect(items[0]).toHaveFocus())
  },
}

export const SelectMetric: Story = {
  render: withModel,
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Energie z makroživin' }))
    await waitFor(() => expect(canvas.getByRole('menuitemradio', { name: 'Energie z makroživin' })).toHaveFocus())

    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitemradio', { name: 'Kalorie' })).toHaveFocus()
    await userEvent.keyboard('{End}')
    await expect(canvas.getByRole('menuitemradio', { name: 'Tuky' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitemradio', { name: 'Energie z makroživin' })).toHaveFocus()

    await userEvent.click(canvas.getByRole('menuitemradio', { name: 'Protein' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('Protein')
    await expect(canvas.getByTestId('metric')).toHaveTextContent('Protein')
    await expect(canvas.queryByRole('menu')).toBeNull()
    const trigger = canvas.getByRole('button', { name: 'Protein' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toHaveFocus()
  },
}

export const DismissMenu: Story = {
  render: withModel,
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'Energie z makroživin' })
    trigger.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menu')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.queryByRole('menu')).toBeNull()
    await expect(trigger).toHaveFocus()

    await userEvent.click(trigger)
    await expect(canvas.getByRole('menu')).toBeInTheDocument()
    await userEvent.click(canvasElement.querySelector('[data-testid="metric"]') as HTMLElement)
    await expect(canvas.queryByRole('menu')).toBeNull()
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}
