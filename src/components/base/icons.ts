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
  chart: [25, 22],
  'chart-inactive': [22, 19.9251],
  check: [24, 22],
  'check-sm': [13, 12],
  community: [30, 22],
  'community-inactive': [30, 22],
  droplet: [16, 22],
  dumbbell: [37, 22],
  'dumbbell-inactive': [36, 22],
  ellipsis: [22, 5],
  fire: [18, 22],
  google: [22, 22],
  house: [22, 22],
  'house-inactive': [22, 22],
  'left-right': [22, 22],
  magnifying: [22, 22],
  plus: [22, 22],
  scale: [21, 22],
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
