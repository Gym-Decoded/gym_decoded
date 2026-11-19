import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import ShopColorChoice from './ShopColorChoice.vue'
import { SHOP_COLORS, SHOP_PRODUCTS, type ShopColorId } from './shop'

const meta = {
  title: 'Shop/ShopColorChoice',
  component: ShopColorChoice,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=332-62' },
  },
  argTypes: {
    color: { control: 'select', options: Object.keys(SHOP_COLORS) },
    modelValue: { control: 'select', options: Object.keys(SHOP_COLORS) },
  },
  args: { color: 'cerna', modelValue: 'cerna', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 174px"><story /></div>' })],
} satisfies Meta<typeof ShopColorChoice>

export default meta
type Story = StoryObj<typeof meta>

export const Selected: Story = {
  play: async ({ canvas, canvasElement }) => {
    const choice = canvas.getByRole('button', { name: 'Černá' })
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    const rect = choice.getBoundingClientRect()
    await expect([rect.width, rect.height]).toEqual([174, 44])
    const style = getComputedStyle(choice)
    await expect(style.backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(style.boxShadow).toBe('rgb(26, 26, 26) 0px 0px 0px 2px inset')

    const swatch = canvasElement.querySelector<HTMLElement>('.shop-color-choice__swatch')!
    const swatchRect = swatch.getBoundingClientRect()
    await expect([swatchRect.left - rect.left, swatchRect.top - rect.top, swatchRect.width]).toEqual([12, 12, 20])
    await expect(getComputedStyle(swatch).backgroundColor).toBe('rgb(37, 42, 50)')

    const label = canvas.getByText('Černá')
    await expect(label.getBoundingClientRect().left - rect.left).toBe(40)
    await expect(getComputedStyle(label).fontWeight).toBe('600')
  },
}

export const NotSelected: Story = {
  args: { color: 'ocelove-modra', modelValue: 'cerna' },
  play: async ({ canvas, userEvent, args }) => {
    const choice = canvas.getByRole('button', { name: 'Ocelově modrá' })
    await expect(choice).toHaveAttribute('aria-pressed', 'false')
    await expect(getComputedStyle(choice).boxShadow).toBe('none')
    await userEvent.click(choice)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('ocelove-modra')
  },
}

export const ProductColors: Story = {
  render: (args) => ({
    components: { ShopColorChoice },
    setup: () => ({ args, variants: SHOP_PRODUCTS['tricko-core'].variants, color: ref<ShopColorId>('cerna') }),
    template: `
      <div role="group" aria-label="Barva" style="display: flex; gap: 13px; width: 361px;">
        <ShopColorChoice v-for="variant in variants" :key="variant.color" :color="variant.color" v-model="color" />
      </div>
      <output data-testid="color">{{ color }}</output>`,
  }),
  play: async ({ canvas, userEvent }) => {
    const black = canvas.getByRole('button', { name: 'Černá' })
    const blue = canvas.getByRole('button', { name: 'Ocelově modrá' })
    await expect(black.getBoundingClientRect().width).toBe(174)
    await userEvent.click(blue)
    await expect(canvas.getByTestId('color')).toHaveTextContent('ocelove-modra')
    await expect(blue).toHaveAttribute('aria-pressed', 'true')
    await expect(black).toHaveAttribute('aria-pressed', 'false')

    await userEvent.tab({ shift: true })
    await expect(black).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('color')).toHaveTextContent('cerna')
  },
}
