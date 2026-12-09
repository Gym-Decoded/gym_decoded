import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DesktopSidebar from './DesktopSidebar.vue'
import { SECTIONS, SIDEBAR_SECTIONS } from '../../router/sections'
import { STORE_URL } from '../../lib/config'

const meta = {
  title: 'Desktop/DesktopSidebar',
  component: DesktopSidebar,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=242-672' },
  },
  argTypes: {
    modelValue: {
      control: 'select',
      options: SIDEBAR_SECTIONS,
    },
  },
  args: { modelValue: 'diary' },
  decorators: [() => ({ template: '<div style="height: 1024px"><story /></div>' })],
} satisfies Meta<typeof DesktopSidebar>

export default meta
type Story = StoryObj<typeof meta>

const PRIMARY = 'rgb(1, 103, 238)'
const MUTED = 'rgb(107, 120, 148)'
const ACTIVE_BG = 'rgb(230, 240, 255)'

const expectActive = async (canvasElement: HTMLElement, label: string, icon: string) => {
  const current = canvasElement.querySelectorAll<HTMLElement>('[aria-current="page"]')
  await expect(current).toHaveLength(1)
  const item = current[0]!
  await expect(item).toHaveTextContent(label)
  await expect(item.querySelector(`[data-icon="${icon}"]`)).toBeInTheDocument()
  await expect(getComputedStyle(item).backgroundColor).toBe(ACTIVE_BG)
  await expect(getComputedStyle(item).color).toBe(PRIMARY)
  await expect(getComputedStyle(item).fontWeight).toBe('600')
}

export const Denik: Story = {
  name: 'Deník',
  args: { modelValue: 'diary' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Tvůj prostor pro pokrok')).toBeInTheDocument()
    await expect(canvas.getByText('Každý den o krok dál.')).toBeInTheDocument()
    await expect(canvas.getByRole('navigation', { name: 'Hlavní navigace' })).toBeInTheDocument()
    await expect(canvas.getAllByRole('link')).toHaveLength(6)
    await expectActive(canvasElement, 'Deník', 'house')
    const shop = canvas.getByRole('link', { name: 'Obchod' })
    await expect(shop.querySelector('[data-icon="cart-inactive"]')).toBeInTheDocument()
    const order = [...canvasElement.querySelectorAll('[data-section]')].map((el) => el.getAttribute('data-section'))
    await expect(order).toEqual(['diary', 'workout', 'statistics', 'community', 'shop', 'settings'])
    const workout = canvas.getByRole('link', { name: 'Trénink' })
    await expect(getComputedStyle(workout).color).toBe(MUTED)
    await expect(getComputedStyle(workout).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    const aside = canvasElement.querySelector<HTMLElement>('.desktop-sidebar')!
    await expect(aside.getBoundingClientRect().width).toBe(240)
    await expect(aside.getBoundingClientRect().height).toBe(1024)
  },
}

export const Trenink: Story = {
  name: 'Trénink',
  args: { modelValue: 'workout' },
  play: async ({ canvasElement }) => expectActive(canvasElement, 'Trénink', 'dumbbell'),
}

export const Statistiky: Story = {
  args: { modelValue: 'statistics' },
  play: async ({ canvasElement }) => expectActive(canvasElement, 'Statistiky', 'chart'),
}

export const Community: Story = {
  args: { modelValue: 'community' },
  play: async ({ canvasElement }) => expectActive(canvasElement, 'Community', 'community'),
}

export const Obchod: Story = {
  args: { modelValue: 'diary' },
  play: async ({ canvas }) => {
    const shop = canvas.getByRole('link', { name: 'Obchod' })
    // The shop is the separate store site, so it is a plain link and never the current item.
    await expect(shop).toHaveAttribute('href', STORE_URL)
    await expect(shop).not.toHaveAttribute('aria-current')
    await expect(shop.querySelector('[data-icon="cart-inactive"]')).toBeInTheDocument()
    await expect(getComputedStyle(shop).color).toBe(MUTED)
    await expect(getComputedStyle(shop).columnGap).toBe('8px')
    await expect(getComputedStyle(shop).paddingRight).toBe('14px')
  },
}

export const Nastaveni: Story = {
  name: 'Nastavení',
  args: { modelValue: 'settings' },
  play: async ({ canvas, canvasElement }) => {
    await expectActive(canvasElement, 'Nastavení', 'user')
    await expect(canvas.getByRole('link', { name: 'Deník' })).not.toHaveAttribute('aria-current')
  },
}

export const Interactive: Story = {
  render: (args) => ({
    components: { DesktopSidebar },
    setup: () => {
      const route = useRoute()
      const active = computed(() => SIDEBAR_SECTIONS.find((id) => SECTIONS[id].path === route.path) ?? 'diary')
      return { args, active }
    },
    template: `
      <div style="display: flex; height: 100%;">
        <DesktopSidebar v-bind="args" :model-value="active" />
        <p data-testid="active" style="padding: 16px">{{ active }}</p>
      </div>`,
  }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const hrefs = SIDEBAR_SECTIONS.map((id) => canvas.getByRole('link', { name: SECTIONS[id].label }).getAttribute('href'))
    await expect(hrefs).toEqual(['/denik', '/trenink', '/statistiky', '/komunita', STORE_URL, '/nastaveni'])

    await userEvent.click(canvas.getByRole('link', { name: 'Community' }))
    await expect(canvas.getByTestId('active')).toHaveTextContent('community')
    await expectActive(canvasElement, 'Community', 'community')

    await userEvent.tab()
    await expect(canvas.getByRole('link', { name: 'Obchod' })).toHaveFocus()

    await userEvent.tab()
    await expect(canvas.getByRole('link', { name: 'Nastavení' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('active')).toHaveTextContent('settings')
  },
}
