import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import DesktopSidebar, { type DesktopSection } from './DesktopSidebar.vue'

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
      options: ['diary', 'workout', 'log', 'statistics', 'community', 'shop', 'settings'],
    },
  },
  args: { modelValue: 'diary', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="height: 1024px"><story /></div>' })],
} satisfies Meta<typeof DesktopSidebar>

export default meta
type Story = StoryObj<typeof meta>

const PRIMARY = 'rgb(1, 103, 238)'
const MUTED = 'rgb(107, 120, 148)'
const ACTIVE_BG = 'rgb(224, 237, 255)'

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
    await expect(canvas.getAllByRole('button')).toHaveLength(7)
    await expectActive(canvasElement, 'Deník', 'house')
    const shop = canvas.getByRole('button', { name: 'Obchod' })
    await expect(shop.querySelector('[data-icon="cart-inactive"]')).toBeInTheDocument()
    const order = [...canvasElement.querySelectorAll('[data-section]')].map((el) => el.getAttribute('data-section'))
    await expect(order).toEqual(['diary', 'workout', 'log', 'statistics', 'community', 'shop', 'settings'])
    const workout = canvas.getByRole('button', { name: 'Trénink' })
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

export const Zapis: Story = {
  name: 'Zápis',
  args: { modelValue: 'log' },
  play: async ({ canvasElement }) => expectActive(canvasElement, 'Zápis', 'plus'),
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
  args: { modelValue: 'shop' },
  play: async ({ canvasElement }) => {
    await expectActive(canvasElement, 'Obchod', 'cart')
    const shop = canvasElement.querySelector<HTMLElement>('[data-section="shop"]')!
    await expect(getComputedStyle(shop).columnGap).toBe('8px')
    await expect(getComputedStyle(shop).paddingRight).toBe('14px')
  },
}

export const Nastaveni: Story = {
  name: 'Nastavení',
  args: { modelValue: 'settings' },
  play: async ({ canvas, canvasElement }) => {
    await expectActive(canvasElement, 'Nastavení', 'user')
    await expect(canvas.getByRole('button', { name: 'Deník' })).not.toHaveAttribute('aria-current')
  },
}

export const Interactive: Story = {
  render: (args) => ({
    components: { DesktopSidebar },
    setup: () => {
      const active = ref<DesktopSection>('diary')
      return { args, active }
    },
    template: `
      <div style="display: flex; height: 100%;">
        <DesktopSidebar v-bind="args" v-model="active" />
        <p data-testid="active" style="padding: 16px">{{ active }}</p>
      </div>`,
  }),
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Community' }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('community')
    await expect(canvas.getByTestId('active')).toHaveTextContent('community')
    await expectActive(canvasElement, 'Community', 'community')

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Obchod' })).toHaveFocus()
    await userEvent.keyboard(' ')
    await expect(canvas.getByTestId('active')).toHaveTextContent('shop')
    await expectActive(canvasElement, 'Obchod', 'cart')

    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Nastavení' })).toHaveFocus()
    await userEvent.keyboard(' ')
    await expect(canvas.getByTestId('active')).toHaveTextContent('settings')
  },
}
