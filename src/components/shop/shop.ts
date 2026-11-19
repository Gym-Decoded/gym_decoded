import ksiltovkaClubUrl from '../../assets/shop/ksiltovka-club.svg'
import ksiltovkaClubTmaveModraUrl from '../../assets/shop/ksiltovka-club-tmave-modra.svg'
import kalhotyCargoUrl from '../../assets/shop/kalhoty-cargo.svg'
import kalhotyCargoPiskovaUrl from '../../assets/shop/kalhoty-cargo-piskova.svg'
import mikinaPumpUrl from '../../assets/shop/mikina-pump.svg'
import mikinaPumpAntracitovaUrl from '../../assets/shop/mikina-pump-antracitova.svg'
import sortkySprintUrl from '../../assets/shop/sortky-sprint.svg'
import sortkySprintVinovaUrl from '../../assets/shop/sortky-sprint-vinova.svg'
import sortkyTrainingUrl from '../../assets/shop/sortky-training.svg'
import sortkyTrainingOlivovaUrl from '../../assets/shop/sortky-training-olivova.svg'
import teplakyCoreUrl from '../../assets/shop/teplaky-core.svg'
import teplakyCoreSvetleSedaUrl from '../../assets/shop/teplaky-core-svetle-seda.svg'
import trickoCoreUrl from '../../assets/shop/tricko-core.svg'
import trickoCoreOceloveModraUrl from '../../assets/shop/tricko-core-ocelove-modra.svg'
import trickoRebelUrl from '../../assets/shop/tricko-rebel.svg'
import trickoRebelGrafitovaUrl from '../../assets/shop/tricko-rebel-grafitova.svg'

export interface ShopColor {
  label: string
  /** Swatch fill used by ShopColorChoice. */
  swatch: string
}

/**
 * Garment colours. `cerna` is the Figma swatch (Obchod / Volba barvy); the other swatches are the mid tones of the
 * illustrations' garment gradients.
 */
export const SHOP_COLORS = {
  cerna: { label: 'Černá', swatch: '#252a32' },
  'ocelove-modra': { label: 'Ocelově modrá', swatch: '#516d88' },
  antracitova: { label: 'Antracitová', swatch: '#3e4149' },
  olivova: { label: 'Olivová', swatch: '#5d6a55' },
  'tmave-modra': { label: 'Tmavě modrá', swatch: '#3d526d' },
  grafitova: { label: 'Grafitová', swatch: '#3e3743' },
  vinova: { label: 'Vínová', swatch: '#764a5a' },
  'svetle-seda': { label: 'Světle šedá', swatch: '#aeb2ba' },
  piskova: { label: 'Písková', swatch: '#a69478' },
  kremova: { label: 'Krémová', swatch: '#dcd0c2' },
} as const satisfies Record<string, ShopColor>

export type ShopColorId = keyof typeof SHOP_COLORS

export interface ShopProductVariant {
  color: ShopColorId
  /** 172 × 172 illustration exported from Figma (scaled down for smaller slots, e.g. the 76 px cart thumbnail). */
  illustration: string
  /** Figma node of the illustration component. */
  nodeId: string
}

export interface ShopProduct {
  name: string
  /** The first variant is the product's default colour. */
  variants: readonly [ShopProductVariant, ...ShopProductVariant[]]
}

export const SHOP_PRODUCTS = {
  'tricko-core': {
    name: 'Tričko Core',
    variants: [
      { color: 'cerna', illustration: trickoCoreUrl, nodeId: '302:11' },
      { color: 'ocelove-modra', illustration: trickoCoreOceloveModraUrl, nodeId: '332:14' },
    ],
  },
  'mikina-pump': {
    name: 'Mikina Pump',
    variants: [
      { color: 'ocelove-modra', illustration: mikinaPumpUrl, nodeId: '302:18' },
      { color: 'antracitova', illustration: mikinaPumpAntracitovaUrl, nodeId: '332:20' },
    ],
  },
  'sortky-training': {
    name: 'Šortky Training',
    variants: [
      { color: 'cerna', illustration: sortkyTrainingUrl, nodeId: '302:25' },
      { color: 'olivova', illustration: sortkyTrainingOlivovaUrl, nodeId: '332:26' },
    ],
  },
  'ksiltovka-club': {
    name: 'Kšiltovka Club',
    variants: [
      { color: 'svetle-seda', illustration: ksiltovkaClubUrl, nodeId: '302:33' },
      { color: 'tmave-modra', illustration: ksiltovkaClubTmaveModraUrl, nodeId: '332:32' },
    ],
  },
  'tricko-rebel': {
    name: 'Tričko Rebel',
    variants: [
      { color: 'kremova', illustration: trickoRebelUrl, nodeId: '309:48' },
      { color: 'grafitova', illustration: trickoRebelGrafitovaUrl, nodeId: '332:39' },
    ],
  },
  'sortky-sprint': {
    name: 'Šortky Sprint',
    variants: [
      { color: 'ocelove-modra', illustration: sortkySprintUrl, nodeId: '309:93' },
      { color: 'vinova', illustration: sortkySprintVinovaUrl, nodeId: '332:46' },
    ],
  },
  'teplaky-core': {
    name: 'Tepláky Core',
    variants: [
      { color: 'antracitova', illustration: teplakyCoreUrl, nodeId: '309:138' },
      { color: 'svetle-seda', illustration: teplakyCoreSvetleSedaUrl, nodeId: '332:51' },
    ],
  },
  'kalhoty-cargo': {
    name: 'Kalhoty Cargo',
    variants: [
      { color: 'olivova', illustration: kalhotyCargoUrl, nodeId: '309:184' },
      { color: 'piskova', illustration: kalhotyCargoPiskovaUrl, nodeId: '332:56' },
    ],
  },
} as const satisfies Record<string, ShopProduct>

export type ShopProductId = keyof typeof SHOP_PRODUCTS

export const SHOP_PRODUCT_IDS = Object.keys(SHOP_PRODUCTS) as ShopProductId[]

/** Colours a product is offered in, e.g. `ShopProductColorId<'tricko-core'>` is `'cerna' | 'ocelove-modra'`. */
export type ShopProductColorId<P extends ShopProductId = ShopProductId> =
  (typeof SHOP_PRODUCTS)[P]['variants'][number]['color']

/** Returns the product variant in the requested colour, falling back to the product's default colour. */
export function shopProductVariant(product: ShopProductId, color?: ShopColorId | null): ShopProductVariant {
  const { variants }: ShopProduct = SHOP_PRODUCTS[product]
  return variants.find((variant) => variant.color === color) ?? variants[0]
}

export const SHOP_SIZES = ['S', 'M', 'L', 'XL'] as const
export type ShopSize = (typeof SHOP_SIZES)[number]

const priceFormat = new Intl.NumberFormat('cs-CZ', {
  style: 'currency',
  currency: 'CZK',
  maximumFractionDigits: 0,
})

/** Formats whole crowns the Czech way (649 → "649 Kč", 1299 → "1 299 Kč"). */
export function formatPrice(crowns: number): string {
  return priceFormat.format(crowns)
}
