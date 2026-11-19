import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ShopCollectionLink from './ShopCollectionLink.vue'

const meta = {
  title: 'Shop/ShopCollectionLink',
  component: ShopCollectionLink,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=309-194' },
  },
  args: { label: 'Trička', onClick: fn() },
} satisfies Meta<typeof ShopCollectionLink>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await document.fonts.ready
    const link = canvas.getByRole('button', { name: 'Trička' })
    const style = getComputedStyle(link)
    await expect(style.backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(style.color).toBe('rgb(26, 26, 26)')
    await expect(style.fontSize).toBe('14px')
    await expect(style.fontWeight).toBe('600')
    await expect(style.paddingLeft).toBe('8px')
    await expect(link.getBoundingClientRect().height).toBe(40)
    await expect(link.getBoundingClientRect().width).toBeCloseTo(60, 0)
    await userEvent.click(link)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const AsLink: Story = {
  args: { label: 'Kšiltovky', href: '#ksiltovky' },
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'Kšiltovky' })
    await expect(link).toHaveAttribute('href', '#ksiltovky')
    await expect(getComputedStyle(link).textDecorationLine).toBe('none')
    await expect(link.getBoundingClientRect().height).toBe(40)
  },
}

export const CollectionList: Story = {
  render: (args) => ({
    components: { ShopCollectionLink },
    setup: () => ({ args, collections: ['Trička', 'Mikiny', 'Šortky', 'Kšiltovky'] }),
    template: `
      <nav aria-label="Kolekce" style="display: flex; gap: 8px;">
        <ShopCollectionLink v-for="name in collections" :key="name" :label="name" @click="args.onClick(name)" />
      </nav>`,
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Mikiny' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalledWith('Mikiny')
  },
}
