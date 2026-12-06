import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import ShopProductIllustration from './ShopProductIllustration.vue'
import { SAMPLE_PRODUCTS, sampleColor, sampleProduct } from './shop.fixtures'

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
    image: { control: 'select', options: SAMPLE_PRODUCTS.flatMap((p) => p.colors.map((c) => c.image_path)) },
  },
  args: { image: 'shop/tricko-core.svg', alt: 'Tričko Core – černá', size: 172 },
} satisfies Meta<typeof ShopProductIllustration>

export default meta
type Story = StoryObj<typeof meta>

/** One story per Figma illustration component (`Obchod / Ilustrace / <produkt>[ / <barva>]`). */
const illustration = (slug: string, code: string): Story => {
  const product = sampleProduct(slug)
  const color = sampleColor(slug, code)
  const alt = `${product.name} – ${color.label.toLowerCase()}`
  return {
    args: { image: color.image_path, alt },
    parameters: { design: { type: 'figma', url: figmaUrl(color.nodeId) } },
    play: async ({ canvas }) => {
      const img = canvas.getByRole<HTMLImageElement>('img', { name: alt })
      await expect(img).toHaveAttribute('data-image', color.image_path)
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

/** A product added only in the database keeps its slot with a neutral placeholder. */
export const MissingImage: Story = {
  args: { image: 'shop/nova-mikina.svg', alt: 'Nová mikina – černá' },
  play: async ({ canvas }) => {
    const placeholder = canvas.getByRole('img', { name: 'Nová mikina – černá' })
    await expect(placeholder.tagName).toBe('SPAN')
    const rect = placeholder.getBoundingClientRect()
    await expect([rect.width, rect.height]).toEqual([172, 172])
  },
}

export const CartThumbnail: Story = {
  name: 'Size 76 (cart thumbnail)',
  args: { size: 76, alt: '' },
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
    setup: () => ({ images: SAMPLE_PRODUCTS.flatMap((p) => p.colors.map((c) => c.image_path)) }),
    template: `
      <div style="display: grid; grid-template-columns: repeat(4, 172px); gap: 16px;">
        <ShopProductIllustration v-for="image in images" :key="image" :image="image" :alt="image" />
      </div>`,
  }),
  parameters: { design: { type: 'figma', url: figmaUrl('300:4262') } },
  play: async ({ canvas }) => {
    const images = canvas.getAllByRole('img')
    await expect(images).toHaveLength(16)
    await expect(new Set(images.map((img) => img.getAttribute('src'))).size).toBe(16)
  },
}
