import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import StatisticsPagination from './StatisticsPagination.vue'

const meta = {
  title: 'Statistics/StatisticsPagination',
  component: StatisticsPagination,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=110-398' },
  },
  args: {
    modelValue: 1,
    pageCount: 2,
    onPrev: fn(),
    onNext: fn(),
    onPage: fn(),
    'onUpdate:modelValue': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof StatisticsPagination>

export default meta
type Story = StoryObj<typeof meta>

const withModel: Story['render'] = (args) => ({
  components: { StatisticsPagination },
  setup() {
    const page = ref(args.modelValue)
    return { args, page }
  },
  template: '<StatisticsPagination v-bind="args" v-model="page" /><p data-testid="page">Stránka {{ page }}</p>',
})

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('navigation', { name: 'Stránkování historie' })).toBeInTheDocument()
    const page1 = canvas.getByRole('button', { name: 'Stránka 1' })
    const page2 = canvas.getByRole('button', { name: 'Stránka 2' })
    await expect(page1).toHaveTextContent('1')
    await expect(page1).toHaveAttribute('aria-current', 'page')
    await expect(page2).not.toHaveAttribute('aria-current')
    await expect(getComputedStyle(page2).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(page2).color).toBe('rgb(25, 74, 138)')
    await expect(page2.getBoundingClientRect().width).toBe(44)

    const prev = canvas.getByRole('button', { name: 'Předchozí stránka' })
    const next = canvas.getByRole('button', { name: 'Další stránka' })
    await expect(prev).toBeDisabled()
    await expect(prev.querySelector('[data-icon="arrow-sm"]')).toBeInTheDocument()
    await expect(next).toBeEnabled()

    await userEvent.click(next)
    await expect(args.onNext).toHaveBeenCalledOnce()
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(2)

    await userEvent.click(page2)
    await expect(args.onPage).toHaveBeenCalledWith(2)
  },
}

export const LastPage: Story = {
  args: { modelValue: 2 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Stránka 2' })).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('button', { name: 'Předchozí stránka' })).toBeEnabled()
    await expect(canvas.getByRole('button', { name: 'Další stránka' })).toBeDisabled()
  },
}

export const VModel: Story = {
  render: withModel,
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Další stránka' }))
    await expect(canvas.getByTestId('page')).toHaveTextContent('Stránka 2')
    await expect(canvas.getByRole('button', { name: 'Stránka 2' })).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('button', { name: 'Další stránka' })).toBeDisabled()

    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí stránka' }))
    await expect(args.onPrev).toHaveBeenCalledOnce()
    await expect(canvas.getByTestId('page')).toHaveTextContent('Stránka 1')

    await userEvent.click(canvas.getByRole('button', { name: 'Stránka 2' }))
    await expect(args.onPage).toHaveBeenCalledWith(2)
    await expect(canvas.getByTestId('page')).toHaveTextContent('Stránka 2')
  },
}

export const ManyPages: Story = {
  args: { modelValue: 5, pageCount: 10 },
  render: withModel,
  play: async ({ canvas, userEvent }) => {
    const pages = canvas.getAllByRole('button', { name: /^Stránka \d+$/ })
    await expect(pages.map((b) => b.textContent?.trim())).toEqual(['3', '4', '5', '6'])
    await expect(canvas.getByRole('button', { name: 'Stránka 5' })).toHaveAttribute('aria-current', 'page')

    await userEvent.click(canvas.getByRole('button', { name: 'Stránka 6' }))
    const shifted = canvas.getAllByRole('button', { name: /^Stránka \d+$/ })
    await expect(shifted.map((b) => b.textContent?.trim())).toEqual(['4', '5', '6', '7'])
  },
}
