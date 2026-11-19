import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ShopTextLink from './ShopTextLink.vue'

const meta = {
  title: 'Shop/ShopTextLink',
  component: ShopTextLink,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=371-4978' },
  },
  args: { label: 'Otevřít', onClick: fn() },
  decorators: [() => ({ template: '<div style="width: 320px"><story /></div>' })],
} satisfies Meta<typeof ShopTextLink>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const row = canvasElement.querySelector<HTMLElement>('.shop-text-link')!
    await expect(row.getBoundingClientRect().width).toBe(320)
    await expect(row.getBoundingClientRect().height).toBe(40)

    const link = canvas.getByRole('button', { name: 'Otevřít' })
    const style = getComputedStyle(link)
    await expect(style.color).toBe('rgb(20, 84, 169)')
    await expect(style.textDecorationLine).toBe('underline')
    await expect(style.fontSize).toBe('14px')
    await expect(style.fontWeight).toBe('600')
    await userEvent.click(link)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const AsLink: Story = {
  args: { label: 'Zásady ochrany osobních údajů', href: '#soukromi' },
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'Zásady ochrany osobních údajů' })
    await expect(link).toHaveAttribute('href', '#soukromi')
    await userEvent.tab()
    await expect(link).toHaveFocus()
  },
}
