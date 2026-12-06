/**
 * Story data mirroring the seeded `shop_catalog` (supabase/migrations/*_shop.sql), with the Figma node of each
 * illustration. The app itself reads the catalogue from the database.
 */
export interface SampleColor {
  code: string
  label: string
  swatch: string
  image_path: string
  nodeId: string
}

export interface SampleProduct {
  slug: string
  name: string
  /** The first colour is the product's default. */
  colors: [SampleColor, ...SampleColor[]]
}

const color = (code: string, label: string, swatch: string, image: string, nodeId: string): SampleColor => ({
  code,
  label,
  swatch,
  image_path: `shop/${image}.svg`,
  nodeId,
})

export const SAMPLE_PRODUCTS: SampleProduct[] = [
  {
    slug: 'tricko-core',
    name: 'Tričko Core',
    colors: [
      color('cerna', 'Černá', '#252a32', 'tricko-core', '302:11'),
      color('ocelove-modra', 'Ocelově modrá', '#516d88', 'tricko-core-ocelove-modra', '332:14'),
    ],
  },
  {
    slug: 'mikina-pump',
    name: 'Mikina Pump',
    colors: [
      color('ocelove-modra', 'Ocelově modrá', '#516d88', 'mikina-pump', '302:18'),
      color('antracitova', 'Antracitová', '#3e4149', 'mikina-pump-antracitova', '332:20'),
    ],
  },
  {
    slug: 'sortky-training',
    name: 'Šortky Training',
    colors: [
      color('cerna', 'Černá', '#252a32', 'sortky-training', '302:25'),
      color('olivova', 'Olivová', '#5d6a55', 'sortky-training-olivova', '332:26'),
    ],
  },
  {
    slug: 'ksiltovka-club',
    name: 'Kšiltovka Club',
    colors: [
      color('svetle-seda', 'Světle šedá', '#aeb2ba', 'ksiltovka-club', '302:33'),
      color('tmave-modra', 'Tmavě modrá', '#3d526d', 'ksiltovka-club-tmave-modra', '332:32'),
    ],
  },
  {
    slug: 'tricko-rebel',
    name: 'Tričko Rebel',
    colors: [
      color('kremova', 'Krémová', '#dcd0c2', 'tricko-rebel', '309:48'),
      color('grafitova', 'Grafitová', '#3e3743', 'tricko-rebel-grafitova', '332:39'),
    ],
  },
  {
    slug: 'sortky-sprint',
    name: 'Šortky Sprint',
    colors: [
      color('ocelove-modra', 'Ocelově modrá', '#516d88', 'sortky-sprint', '309:93'),
      color('vinova', 'Vínová', '#764a5a', 'sortky-sprint-vinova', '332:46'),
    ],
  },
  {
    slug: 'teplaky-core',
    name: 'Tepláky Core',
    colors: [
      color('antracitova', 'Antracitová', '#3e4149', 'teplaky-core', '309:138'),
      color('svetle-seda', 'Světle šedá', '#aeb2ba', 'teplaky-core-svetle-seda', '332:51'),
    ],
  },
  {
    slug: 'kalhoty-cargo',
    name: 'Kalhoty Cargo',
    colors: [
      color('olivova', 'Olivová', '#5d6a55', 'kalhoty-cargo', '309:184'),
      color('piskova', 'Písková', '#a69478', 'kalhoty-cargo-piskova', '332:56'),
    ],
  },
]

export function sampleProduct(slug: string): SampleProduct {
  return SAMPLE_PRODUCTS.find((product) => product.slug === slug)!
}

export function sampleColor(slug: string, code: string): SampleColor {
  return sampleProduct(slug).colors.find((c) => c.code === code)!
}
