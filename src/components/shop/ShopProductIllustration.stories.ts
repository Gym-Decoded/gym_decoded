import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import ShopProductIllustration from './ShopProductIllustration.vue'
import {
  SHOP_COLORS,
  SHOP_PRODUCT_IDS,
  SHOP_PRODUCTS,
  shopProductVariant,
  type ShopColorId,
  type ShopProductId,
} from './shop'

const figmaUrl = (nodeId: string) =>
  `https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=${nodeId.replace(':', '-')}`

const meta = {
  title: 'Shop/ShopProductIllustration',
  component: ShopProductIllustration,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: figmaUrl('302:11') },
  },
  argTypes: {
    product: { control: 'select', options: SHOP_PRODUCT_IDS },
    color: { control: 'select', options: Object.keys(SHOP_COLORS) },
  },
  args: { product: 'tricko-core', size: 172 },
} satisfies Meta<typeof ShopProductIllustration>

export default meta
type Story = StoryObj<typeof meta>

/** One story per Figma illustration component (`Obchod / Ilustrace / <produkt>[ / <barva>]`). */
const illustration = (product: ShopProductId, color: ShopColorId): Story => {
  const { nodeId } = shopProductVariant(product, color)
  const name = SHOP_PRODUCTS[product].name
  const colorLabel = SHOP_COLORS[color].label
  return {
    args: { product, color },
    parameters: { design: { type: 'figma', url: figmaUrl(nodeId) } },
    play: async ({ canvas }) => {
      const img = canvas.getByRole<HTMLImageElement>('img', { name: `${name} – ${colorLabel.toLowerCase()}` })
      await expect(img).toHaveAttribute('data-product', product)
      await expect(img).toHaveAttribute('data-color', color)
      await waitFor(() => expect(img.naturalWidth).toBe(172))
      await expect(img.naturalHeight).toBe(172)
      const rect = img.getBoundingClientRect()
      await expect(rect.width).toBe(172)
      await expect(rect.height).toBe(172)
    },
  }
}

export const TrickoCore: Story = { name: 'Tričko Core', ...illustration('tricko-core', 'cerna') }
export const MikinaPump: Story = { name: 'Mikina Pump', ...illustration('mikina-pump', 'ocelove-modra') }
export const SortkyTraining: Story = { name: 'Šortky Training', ...illustration('sortky-training', 'cerna') }
export const KsiltovkaClub: Story = { name: 'Kšiltovka Club', ...illustration('ksiltovka-club', 'svetle-seda') }
export const TrickoRebel: Story = { name: 'Tričko Rebel', ...illustration('tricko-rebel', 'kremova') }
export const SortkySprint: Story = { name: 'Šortky Sprint', ...illustration('sortky-sprint', 'ocelove-modra') }
export const TeplakyCore: Story = { name: 'Tepláky Core', ...illustration('teplaky-core', 'antracitova') }
export const KalhotyCargo: Story = { name: 'Kalhoty Cargo', ...illustration('kalhoty-cargo', 'olivova') }

export const TrickoCoreOceloveModra: Story = { name: 'Tričko Core / Ocelově modrá', ...illustration('tricko-core', 'ocelove-modra') }
export const MikinaPumpAntracitova: Story = { name: 'Mikina Pump / Antracitová', ...illustration('mikina-pump', 'antracitova') }
export const SortkyTrainingOlivova: Story = { name: 'Šortky Training / Olivová', ...illustration('sortky-training', 'olivova') }
export const KsiltovkaClubTmaveModra: Story = { name: 'Kšiltovka Club / Tmavě modrá', ...illustration('ksiltovka-club', 'tmave-modra') }
export const TrickoRebelGrafitova: Story = { name: 'Tričko Rebel / Grafitová', ...illustration('tricko-rebel', 'grafitova') }
export const SortkySprintVinova: Story = { name: 'Šortky Sprint / Vínová', ...illustration('sortky-sprint', 'vinova') }
export const TeplakyCoreSvetleSeda: Story = { name: 'Tepláky Core / Světle šedá', ...illustration('teplaky-core', 'svetle-seda') }
export const KalhotyCargoPiskova: Story = { name: 'Kalhoty Cargo / Písková', ...illustration('kalhoty-cargo', 'piskova') }

export const UnofferedColorFallsBack: Story = {
  args: { product: 'kalhoty-cargo', color: 'vinova' },
  parameters: { design: { type: 'figma', url: figmaUrl('309:184') } },
  play: async ({ canvas }) => {
    const img = canvas.getByRole('img', { name: 'Kalhoty Cargo – olivová' })
    await expect(img).toHaveAttribute('data-color', 'olivova')
  },
}

export const CartThumbnail: Story = {
  name: 'Size 76 (cart thumbnail)',
  args: { product: 'tricko-core', size: 76, decorative: true },
  parameters: { design: { type: 'figma', url: figmaUrl('302:46') } },
  play: async ({ canvasElement }) => {
    const img = canvasElement.querySelector('img')!
    await expect(img).toHaveAttribute('alt', '')
    const rect = img.getBoundingClientRect()
    await expect(rect.width).toBe(76)
    await expect(rect.height).toBe(76)
  },
}

export const Gallery: Story = {
  render: () => ({
    components: { ShopProductIllustration },
    setup: () => ({ products: SHOP_PRODUCT_IDS, SHOP_PRODUCTS }),
    template: `
      <div style="display: grid; grid-template-columns: repeat(4, 172px); gap: 16px;">
        <template v-for="product in products" :key="product">
          <ShopProductIllustration
            v-for="variant in SHOP_PRODUCTS[product].variants"
            :key="variant.color"
            :product="product"
            :color="variant.color"
          />
        </template>
      </div>`,
  }),
  parameters: { design: { type: 'figma', url: figmaUrl('300:4262') } },
  play: async ({ canvas }) => {
    const images = canvas.getAllByRole('img')
    await expect(images).toHaveLength(16)
    await expect(new Set(images.map((img) => img.getAttribute('src'))).size).toBe(16)
  },
}
