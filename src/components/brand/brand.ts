import symbolBrandUrl from '../../assets/brand/symbol-brand.svg'
import symbolInverseUrl from '../../assets/brand/symbol-inverse.svg'
import symbolMonoUrl from '../../assets/brand/symbol-mono.svg'

/** `brand` on light backgrounds, `inverse` on blue/dark backgrounds, `mono` for single-colour use. */
export type BrandColor = 'brand' | 'inverse' | 'mono'

export const BRAND_COLORS: BrandColor[] = ['brand', 'inverse', 'mono']

export const BRAND_NAME = 'Gym Decoded'

// Every Figma size of the symbol uses the same geometry, so one vector per colour is scaled.
export const SYMBOL_URLS: Record<BrandColor, string> = {
  brand: symbolBrandUrl,
  inverse: symbolInverseUrl,
  mono: symbolMonoUrl,
}

export const SYMBOL_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128] as const
export type SymbolSize = (typeof SYMBOL_SIZES)[number]

export interface WordmarkMetrics {
  /** Symbol edge length in px. */
  symbol: number
  gap: number
  fontSize: number
  lineHeight: number
}

/** Brand / Horizontal: size is the component height (Figma 278:651). */
export const HORIZONTAL_METRICS = {
  24: { symbol: 24, gap: 6, fontSize: 11, lineHeight: 13 },
  32: { symbol: 32, gap: 8, fontSize: 14, lineHeight: 16 },
  40: { symbol: 40, gap: 10, fontSize: 18, lineHeight: 21 },
  48: { symbol: 48, gap: 12, fontSize: 22, lineHeight: 25 },
  64: { symbol: 64, gap: 16, fontSize: 29, lineHeight: 33 },
  80: { symbol: 80, gap: 20, fontSize: 36, lineHeight: 41 },
} as const satisfies Record<number, WordmarkMetrics>
export type HorizontalSize = keyof typeof HORIZONTAL_METRICS

/** Brand / Stacked: size is the component height (Figma 278:762). */
export const STACKED_METRICS = {
  48: { symbol: 23, gap: 3, fontSize: 9, lineHeight: 11 },
  64: { symbol: 31, gap: 4, fontSize: 12, lineHeight: 14 },
  96: { symbol: 46, gap: 7, fontSize: 17, lineHeight: 20 },
  128: { symbol: 61, gap: 9, fontSize: 23, lineHeight: 26 },
  192: { symbol: 92, gap: 13, fontSize: 35, lineHeight: 40 },
} as const satisfies Record<number, WordmarkMetrics>
export type StackedSize = keyof typeof STACKED_METRICS

export const APP_ICON_SIZES = [128, 192, 256, 512, 1024] as const
export type AppIconSize = (typeof APP_ICON_SIZES)[number]
