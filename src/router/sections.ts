import type { IconName } from '../components/base/icons'
import { STORE_URL } from '../lib/config'
import { paths } from './paths'

/** Top-level app area a route belongs to (`RouteMeta.section`); `shop` is the link to the separate store. */
export type Section = 'diary' | 'workout' | 'log' | 'statistics' | 'community' | 'shop' | 'settings'

/** Sections with their own navigation item; logging screens open from the diary. */
export type NavSection = Exclude<Section, 'log'>

export interface SectionItem {
  label: string
  path: string
  /** Opens another site (the store) instead of an app route. */
  external?: boolean
  icon: IconName
  /** Bottom bar icon while the tab is inactive. */
  inactiveIcon?: IconName
  sidebar: {
    /** Sidebar icon while the item is inactive (defaults to `icon`). */
    inactiveIcon?: IconName
    /** Rendered icon width in px (Figma scales most icons to 22 px wide); natural size when omitted. */
    iconWidth?: number
    /** Figma lays out the Obchod item with an 8 px icon gap and 14 px side padding. */
    compact?: boolean
  }
}

export const SECTIONS: Readonly<Record<NavSection, SectionItem>> = {
  diary: { label: 'Deník', path: `/${paths.diary}`, icon: 'house', inactiveIcon: 'house-inactive', sidebar: { iconWidth: 22 } },
  workout: { label: 'Trénink', path: `/${paths.workouts}`, icon: 'dumbbell', inactiveIcon: 'dumbbell-inactive', sidebar: { iconWidth: 22 } },
  statistics: { label: 'Statistiky', path: `/${paths.statistics}`, icon: 'chart', inactiveIcon: 'chart-inactive', sidebar: { iconWidth: 22 } },
  community: { label: 'Community', path: `/${paths.community}`, icon: 'community', inactiveIcon: 'community-inactive', sidebar: { iconWidth: 22 } },
  shop: { label: 'Obchod', path: STORE_URL, external: true, icon: 'cart', inactiveIcon: 'cart-inactive', sidebar: { inactiveIcon: 'cart-inactive', compact: true } },
  settings: { label: 'Nastavení', path: `/${paths.settings}`, icon: 'user', sidebar: { iconWidth: 18 } },
}

export const BOTTOM_NAV_SECTIONS = ['diary', 'workout', 'shop', 'statistics', 'community'] as const satisfies readonly NavSection[]
export const SIDEBAR_SECTIONS = ['diary', 'workout', 'statistics', 'community', 'shop', 'settings'] as const satisfies readonly NavSection[]

export type BottomNavSection = (typeof BOTTOM_NAV_SECTIONS)[number]
export type SidebarSection = (typeof SIDEBAR_SECTIONS)[number]

function isIn<T extends Section>(list: readonly T[], section: Section): section is T {
  return (list as readonly Section[]).includes(section)
}

/** Navigation item highlighted for a section; screens without their own item highlight the diary. */
export const bottomNavSection = (section: Section): BottomNavSection => (isIn(BOTTOM_NAV_SECTIONS, section) ? section : 'diary')
export const sidebarSection = (section: Section): SidebarSection => (isIn(SIDEBAR_SECTIONS, section) ? section : 'diary')
