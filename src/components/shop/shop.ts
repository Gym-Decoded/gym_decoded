const images = import.meta.glob<string>('../../assets/shop/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

/**
 * Bundled illustration of a catalogue image (`shop_product_colors.image_path`, e.g. "shop/tricko-core.svg");
 * undefined when the app has no such asset, so products added only in the database still render.
 */
export function shopImageUrl(imagePath: string | null | undefined): string | undefined {
  return imagePath ? images[`../../assets/${imagePath}`] : undefined
}

export const SHOP_SIZES = ['S', 'M', 'L', 'XL'] as const
