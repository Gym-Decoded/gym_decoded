import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import ShopCartItem from './ShopCartItem.vue'
import { SHOP_SIZES } from './shop'

interface CartLine {
  id: number
  name: string
  image: string
  colorLabel: string
  size: string
  price: number
}

const BLACK_800 = 'rgb(26, 26, 26)'
const NEUTRAL_900 = 'rgb(99, 105, 121)'

const meta = {
  title: 'Shop/ShopCartItem',
  component: ShopCartItem,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=302-45' },
  },
  argTypes: {
    size: { control: 'inline-radio', options: SHOP_SIZES },
  },
  args: { name: 'Tričko Core', image: 'shop/tricko-core.svg', colorLabel: 'Černá', size: 'M', quantity: 1, price: 649, onRemove: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ShopCartItem>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const item = canvas.getByRole('article', { name: 'Tričko Core' })
    const rect = item.getBoundingClientRect()
    await expect(rect.width).toBe(361)
    await expect(rect.height).toBe(128)
    await expect(getComputedStyle(item).backgroundColor).toBe('rgb(248, 249, 252)')

    const img = canvasElement.querySelector<HTMLImageElement>('img')!
    const imgRect = img.getBoundingClientRect()
    await expect([imgRect.left - rect.left, imgRect.top - rect.top, imgRect.width, imgRect.height]).toEqual([16, 16, 76, 76])

    const name = canvas.getByText('Tričko Core')
    await expect(name.getBoundingClientRect().left - rect.left).toBe(108)
    await expect(name.getBoundingClientRect().top - rect.top).toBe(16)
    await expect(getComputedStyle(name).color).toBe(BLACK_800)
    const detail = canvas.getByText('Černá · 1 ks')
    await expect(getComputedStyle(detail).color).toBe(NEUTRAL_900)
    await expect(detail.getBoundingClientRect().top - rect.top).toBeCloseTo(42, 0)
    await expect(canvas.getByText('Velikost M').getBoundingClientRect().top - rect.top).toBeCloseTo(63, 0)

    const price = canvas.getByText('649 Kč')
    await expect(rect.right - price.getBoundingClientRect().right).toBe(16)
    await expect(price.getBoundingClientRect().top - rect.top).toBe(16)

    const remove = canvas.getByRole('button', { name: 'Odebrat Tričko Core' })
    await expect(remove).toHaveTextContent('Odebrat')
    await expect(rect.right - remove.getBoundingClientRect().right).toBe(16)
    await expect(rect.bottom - remove.getBoundingClientRect().bottom).toBe(16)
    await expect(remove.getBoundingClientRect().height).toBe(44)
    await userEvent.click(remove)
    await expect(args.onRemove).toHaveBeenCalledOnce()
  },
}

export const ColorAndQuantity: Story = {
  args: { name: 'Šortky Sprint', image: 'shop/sortky-sprint-vinova.svg', colorLabel: 'Vínová', size: 'XL', quantity: 2, price: 1598 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('article', { name: 'Šortky Sprint' })).toBeVisible()
    await expect(canvas.getByText('Vínová · 2 ks')).toBeVisible()
    await expect(canvas.getByText('Velikost XL')).toBeVisible()
    await expect(canvas.getByText('1 598 Kč')).toBeVisible()
    await expect(canvasElement.querySelector('img')).toHaveAttribute('data-image', 'shop/sortky-sprint-vinova.svg')
  },
}

export const RemoveFromCart: Story = {
  render: (args) => ({
    components: { ShopCartItem },
    setup: () => {
      const items = ref<CartLine[]>([
        { id: 1, name: 'Tričko Core', image: 'shop/tricko-core.svg', colorLabel: 'Černá', size: 'M', price: 649 },
        { id: 2, name: 'Kšiltovka Club', image: 'shop/ksiltovka-club-tmave-modra.svg', colorLabel: 'Tmavě modrá', size: 'S', price: 449 },
      ])
      const remove = (id: number) => {
        items.value = items.value.filter((item) => item.id !== id)
      }
      return { args, items, remove }
    },
    template: `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <ShopCartItem
          v-for="item in items"
          :key="item.id"
          :name="item.name"
          :image="item.image"
          :color-label="item.colorLabel"
          :size="item.size"
          :price="item.price"
          @remove="remove(item.id)"
        />
        <output data-testid="count">{{ items.length }}</output>
      </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole('article')).toHaveLength(2)
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Odebrat Tričko Core' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('count')).toHaveTextContent('1')
    await expect(canvas.queryByRole('article', { name: 'Tričko Core' })).toBeNull()
    await expect(canvas.getByRole('article', { name: 'Kšiltovka Club' })).toBeVisible()
  },
}
