import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import BottomNavbar from './BottomNavbar.vue'
import { BOTTOM_NAV_SECTIONS, SECTIONS } from '../../router/sections'
import { STORE_URL } from '../../lib/config'

const meta = {
  title: 'Navigation/BottomNavbar',
  component: BottomNavbar,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=48-672' },
  },
  argTypes: {
    modelValue: { control: 'inline-radio', options: BOTTOM_NAV_SECTIONS },
  },
  args: { modelValue: 'diary' },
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
    const diary = canvas.getByRole('link', { name: 'Deník' })
    await expect(diary).toHaveAttribute('aria-current', 'page')
    await expect(diary.querySelector('[data-icon="house"]')).toBeInTheDocument()
    await expect(getComputedStyle(diary).color).toBe(PRIMARY)
    await expect(canvasElement.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    const workout = canvas.getByRole('link', { name: 'Trénink' })
    await expect(workout.querySelector('[data-icon="dumbbell-inactive"]')).toBeInTheDocument()
    await expect(getComputedStyle(workout).color).toBe(MUTED)
  },
}

export const ReselectActive: Story = {
  args: { modelValue: 'diary' },
  render: (args) => ({
    components: { BottomNavbar },
    setup: () => ({ args }),
    template: '<BottomNavbar v-bind="args" /><p data-testid="path">{{ $route.fullPath }}</p>',
  }),
  play: async ({ canvas, userEvent }) => {
    const diary = canvas.getByRole('link', { name: 'Deník' })
    await expect(diary).toHaveAttribute('href', '/denik')
    // The active house must still be a link so it can lead back to the diary start page.
    await userEvent.click(diary)
    await expect(canvas.getByTestId('path')).toHaveTextContent('/denik')
  },
}

export const Statistiky: Story = {
  args: { modelValue: 'statistics' },
  play: async ({ canvas }) => {
    const stats = canvas.getByRole('link', { name: 'Statistiky' })
    await expect(stats).toHaveAttribute('aria-current', 'page')
    await expect(stats.querySelector('[data-icon="chart"]')).toBeInTheDocument()
    const diary = canvas.getByRole('link', { name: 'Deník' })
    await expect(diary).not.toHaveAttribute('aria-current')
    await expect(diary.querySelector('[data-icon="house-inactive"]')).toBeInTheDocument()
  },
}

export const Trenink: Story = {
  name: 'Trénink',
  args: { modelValue: 'workout' },
  play: async ({ canvas }) => {
    const workout = canvas.getByRole('link', { name: 'Trénink' })
    await expect(workout).toHaveAttribute('aria-current', 'page')
    await expect(workout.querySelector('[data-icon="dumbbell"]')).toBeInTheDocument()
    await expect(getComputedStyle(workout).color).toBe(PRIMARY)
  },
}

export const Community: Story = {
  args: { modelValue: 'community' },
  play: async ({ canvas }) => {
    const community = canvas.getByRole('link', { name: 'Community' })
    await expect(community).toHaveAttribute('aria-current', 'page')
    await expect(community.querySelector('[data-icon="community"]')).toBeInTheDocument()
    await expect(canvas.getByRole('link', { name: 'Statistiky' }).querySelector('[data-icon="chart-inactive"]')).toBeInTheDocument()
  },
}

export const Obchod: Story = {
  args: { modelValue: 'diary' },
  play: async ({ canvas, canvasElement }) => {
    const shop = canvas.getByRole('link', { name: 'Obchod' })
    // The shop is the separate store site, so it is a plain link and never the current tab.
    await expect(shop).toHaveAttribute('href', STORE_URL)
    await expect(shop).not.toHaveAttribute('aria-current')
    await expect(shop.querySelector('[data-icon="cart-inactive"]')).toBeInTheDocument()
    await expect(getComputedStyle(shop).color).toBe(MUTED)
    const order = [...canvasElement.querySelectorAll('[data-tab]')].map((el) => el.getAttribute('data-tab'))
    await expect(order).toEqual(['diary', 'workout', 'shop', 'statistics', 'community'])
  },
}

export const Interactive: Story = {
  render: (args) => ({
    components: { BottomNavbar },
    setup: () => {
      const route = useRoute()
      const active = computed(() => BOTTOM_NAV_SECTIONS.find((id) => SECTIONS[id].path === route.path) ?? 'diary')
      return { args, active }
    },
    template: '<BottomNavbar v-bind="args" :model-value="active" /><p data-testid="active">{{ active }}</p>',
  }),
  play: async ({ canvas, userEvent }) => {
    const order = BOTTOM_NAV_SECTIONS.map((id) => canvas.getByRole('link', { name: SECTIONS[id].label }).getAttribute('href'))
    await expect(order).toEqual(['/denik', '/trenink', STORE_URL, '/statistiky', '/komunita'])

    const stats = canvas.getByRole('link', { name: 'Statistiky' })
    await userEvent.click(stats)
    await expect(canvas.getByTestId('active')).toHaveTextContent('statistics')
    await expect(stats).toHaveAttribute('aria-current', 'page')
    await expect(canvas.getByRole('link', { name: 'Deník' })).not.toHaveAttribute('aria-current')
    await expect(canvas.getByRole('link', { name: 'Obchod' }).querySelector('[data-icon="cart-inactive"]')).toBeInTheDocument()

    await userEvent.tab()
    await expect(canvas.getByRole('link', { name: 'Community' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('active')).toHaveTextContent('community')
  },
}
