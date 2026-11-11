import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import AppIcon from './AppIcon.vue'
import { ICON_NAMES, ICON_SIZES } from './icons'

const meta = {
  title: 'Base/AppIcon',
  component: AppIcon,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=11-66' },
  },
  argTypes: {
    name: { control: 'select', options: ICON_NAMES },
  },
  args: { name: 'house' },
} satisfies Meta<typeof AppIcon>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const icon = canvasElement.querySelector<HTMLElement>('[data-icon="house"]')!
    await expect(icon).toHaveAttribute('aria-hidden', 'true')
    await expect(icon.getBoundingClientRect().width).toBe(22)
    await expect(icon.getBoundingClientRect().height).toBe(22)
  },
}

export const WithLabel: Story = {
  args: { name: 'droplet', label: 'Voda' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Voda' })).toBeInTheDocument()
  },
}

export const Colored: Story = {
  args: { name: 'droplet' },
  decorators: [() => ({ template: '<div style="color: var(--color-primary-main)"><story /></div>' })],
  play: async ({ canvasElement }) => {
    const icon = canvasElement.querySelector<HTMLElement>('[data-icon="droplet"]')!
    await expect(getComputedStyle(icon).backgroundColor).toBe('rgb(1, 103, 238)')
  },
}

export const Scaled: Story = {
  args: { name: 'arrow-sm', width: 28 },
  play: async ({ canvasElement }) => {
    const rect = canvasElement.querySelector<HTMLElement>('[data-icon="arrow-sm"]')!.getBoundingClientRect()
    await expect(rect.width).toBe(28)
    await expect(rect.height).toBe(16)
  },
}

export const Gallery: Story = {
  render: () => ({
    components: { AppIcon },
    setup: () => ({ names: ICON_NAMES }),
    template: `
      <div style="display: grid; grid-template-columns: repeat(6, 96px); gap: 16px;">
        <figure v-for="n in names" :key="n" style="display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 0;">
          <AppIcon :name="n" />
          <figcaption class="text-body-xs" style="color: var(--color-neutral-900)">{{ n }}</figcaption>
        </figure>
      </div>`,
  }),
  play: async ({ canvasElement }) => {
    for (const name of ICON_NAMES) {
      const icon = canvasElement.querySelector<HTMLElement>(`[data-icon="${name}"]`)!
      const [w] = ICON_SIZES[name]
      await expect(icon.getBoundingClientRect().width).toBeCloseTo(w, 1)
    }
  },
}
