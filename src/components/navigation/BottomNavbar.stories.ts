import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import BottomNavbar, { type BottomNavTab } from './BottomNavbar.vue'

const meta = {
  title: 'Navigation/BottomNavbar',
  component: BottomNavbar,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=48-672' },
  },
  argTypes: {
    modelValue: { control: 'inline-radio', options: ['diary', 'workout', 'shop', 'statistics', 'community'] },
  },
  args: { modelValue: 'diary', 'onUpdate:modelValue': fn(), onSelect: fn() },
  decorators: [() => ({ template: '<div style="width: 393px"><story /></div>' })],
} satisfies Meta<typeof BottomNavbar>

export default meta
type Story = StoryObj<typeof meta>

const PRIMARY = 'rgb(1, 103, 238)'
const MUTED = 'rgb(118, 129, 152)'

export const Denik: Story = {
  name: 'Deník',
  args: { modelValue: 'diary' },
  play: async ({ canvas, canvasElement }) => {
    const nav = canvas.getByRole('navigation', { name: 'Hlavní navigace' })
    await expect(getComputedStyle(nav).backgroundColor).toBe('rgb(248, 249, 252)')
    const diary = canvas.getByRole('button', { name: 'Deník' })
    await expect(diary).toHaveAttribute('aria-current', 'page')
    await expect(diary.querySelector('[data-icon="house"]')).toBeInTheDocument()
    await expect(getComputedStyle(diary).color).toBe(PRIMARY)
    await expect(canvasElement.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    const workout = canvas.getByRole('button', { name: 'Trénink' })
    await expect(workout.querySelector('[data-icon="dumbbell-inactive"]')).toBeInTheDocument()
    await expect(getComputedStyle(workout).color).toBe(MUTED)
  },
}

export const ReselectActive: Story = {
  args: { modelValue: 'diary' },
  play: async ({ canvas, userEvent, args }) => {
    // The active house must still be clickable so it can lead back to the diary start page.
    await userEvent.click(canvas.getByRole('button', { name: 'Deník' }))
    await expect(args.onSelect).toHaveBeenCalledWith('diary')
  },
}

export const Statistiky: Story = {
  args: { modelValue: 'statistics' },
  play: async ({ canvas }) => {
    const stats = canvas.getByRole('button', { name: 'Statistiky' })
    await expect(stats).toHaveAttribute('aria-current', 'page')
    await expect(stats.querySelector('[data-icon="chart"]')).toBeInTheDocument()
    const diary = canvas.getByRole('button', { name: 'Deník' })
    await expect(diary).not.toHaveAttribute('aria-current')
    await expect(diary.querySelector('[data-icon="house-inactive"]')).toBeInTheDocument()
  },
}

export const Trenink: Story = {
  name: 'Trénink',
  args: { modelValue: 'workout' },
  play: async ({ canvas }) => {
    const workout = canvas.getByRole('button', { name: 'Trénink' })
    await expect(workout).toHaveAttribute('aria-current', 'page')
    await expect(workout.querySelector('[data-icon="dumbbell"]')).toBeInTheDocument()
    await expect(getComputedStyle(workout).color).toBe(PRIMARY)
  },
}

export const Community: Story = {
  args: { modelValue: 'community' },
  play: async ({ canvas }) => {
    const community = canvas.getByRole('button', { name: 'Community' })
    await expect(community).toHaveAttribute('aria-current', 'page')
    await expect(community.querySelector('[data-icon="community"]')).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Statistiky' }).querySelector('[data-icon="chart-inactive"]')).toBeInTheDocument()
  },
}

export const Obchod: Story = {
  args: { modelValue: 'shop' },
  play: async ({ canvas, canvasElement }) => {
    const shop = canvas.getByRole('button', { name: 'Obchod' })
    await expect(shop).toHaveAttribute('aria-current', 'page')
    await expect(shop.querySelector('[data-icon="cart"]')).toBeInTheDocument()
    await expect(getComputedStyle(shop).color).toBe(PRIMARY)
    await expect(canvas.getByRole('button', { name: 'Deník' }).querySelector('[data-icon="house-inactive"]')).toBeInTheDocument()
    const order = [...canvasElement.querySelectorAll('[data-tab]')].map((el) => el.getAttribute('data-tab'))
    await expect(order).toEqual(['diary', 'workout', 'shop', 'statistics', 'community'])
  },
}

export const Interactive: Story = {
  render: (args) => ({
    components: { BottomNavbar },
    setup: () => {
      const active = ref<BottomNavTab>('diary')
      return { args, active }
    },
    template: '<BottomNavbar v-bind="args" v-model="active" /><p data-testid="active">{{ active }}</p>',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const stats = canvas.getByRole('button', { name: 'Statistiky' })
    await userEvent.click(stats)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('statistics')
    await expect(canvas.getByTestId('active')).toHaveTextContent('statistics')
    await expect(stats).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('button', { name: 'Deník' })).not.toHaveAttribute('aria-current')
    await expect(canvas.getByRole('button', { name: 'Obchod' }).querySelector('[data-icon="cart-inactive"]')).toBeInTheDocument()

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Community' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('active')).toHaveTextContent('community')
  },
}
