export const ICON_SIZES = {
  'angle-left': [12, 21],
  'angle-right': [12, 21],
  apple: [18, 22],
  'arrow-sm': [14, 8],
  barcode: [22, 22],
  'breakfast-inactive': [27, 22],
  burger: [25, 22],
  'burger-inactive': [25, 22],
  calendar: [21, 22],
  'calendar-inactive': [21, 22],
  camera: [24, 24],
  cart: [24, 22],
  'cart-inactive': [23, 22],
  chart: [25, 22],
  'chart-inactive': [22, 19.9251],
  check: [24, 22],
  'check-sm': [13, 12],
  'check-thin': [24, 24],
  'chevron-left-20': [20, 20],
  'close-20': [20, 20],
  community: [30, 22],
  comment: [24, 24],
  'community-inactive': [30, 22],
  drag: [14, 22],
  droplet: [16, 22],
  dumbbell: [37, 22],
  'dumbbell-inactive': [37, 22],
  ellipsis: [22, 5],
  fire: [18, 22],
  google: [22, 22],
  house: [22, 22],
  'house-inactive': [22, 22],
  'left-right': [22, 22],
  magnifying: [22, 22],
  plus: [22, 22],
  'plus-16': [16, 16],
  'qr-code': [24, 24],
  scale: [21, 22],
  'scan-frame': [62, 62],
  'scan-guide': [202, 202],
  'search-20': [20, 20],
  'search-24': [24, 24],
  'snack-inactive': [22, 22],
  star: [23, 22],
  'star-inactive': [23, 22],
  'turkey-inactive': [23, 22],
  user: [18, 22],
  'user-inactive': [19, 22],
  voice: [17, 22],
} as const satisfies Record<string, readonly [number, number]>

export type IconName = keyof typeof ICON_SIZES

export const ICON_NAMES = Object.keys(ICON_SIZES) as IconName[]

const iconUrls = import.meta.glob<string>('../../assets/icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function iconUrl(name: IconName): string {
  const url = iconUrls[`../../assets/icons/${name}.svg`]
  if (!url) throw new Error(`Unknown icon: ${name}`)
  return url
}
