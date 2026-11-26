<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'

export type DesktopSection = 'diary' | 'workout' | 'statistics' | 'community' | 'shop' | 'settings'

const active = defineModel<DesktopSection>({ default: 'diary' })

/** Fired on every activation, including the already active section. */
const emit = defineEmits<{ select: [section: DesktopSection] }>()

function activate(section: DesktopSection) {
  active.value = section
  emit('select', section)
}

withDefaults(
  defineProps<{
    homeTo?: string
    tagline?: string
    footer?: string
  }>(),
  {
    tagline: 'Tvůj prostor pro pokrok',
    footer: 'Každý den o krok dál.',
  },
)

interface SidebarItem {
  id: DesktopSection
  label: string
  icon: IconName
  /** Icon shown while the item is inactive (defaults to `icon`). */
  inactiveIcon?: IconName
  /** Rendered icon width in px (Figma scales most icons to 22 px wide); natural size when omitted. */
  iconWidth?: number
  /** Figma lays out the Obchod item with an 8 px icon gap and 14 px side padding. */
  compact?: boolean
}

const items: SidebarItem[] = [
  { id: 'diary', label: 'Deník', icon: 'house', iconWidth: 22 },
  { id: 'workout', label: 'Trénink', icon: 'dumbbell', iconWidth: 22 },
  { id: 'statistics', label: 'Statistiky', icon: 'chart', iconWidth: 22 },
  { id: 'community', label: 'Community', icon: 'community', iconWidth: 22 },
  { id: 'shop', label: 'Obchod', icon: 'cart', inactiveIcon: 'cart-inactive', compact: true },
  { id: 'settings', label: 'Nastavení', icon: 'user', iconWidth: 18 },
]
</script>

<template>
  <aside class="desktop-sidebar">
    <component
      :is="homeTo ? RouterLink : 'p'"
      :to="homeTo"
      :aria-label="homeTo ? 'Gym Decoded – Deník' : undefined"
      class="desktop-sidebar__brand text-heading-sm-d"
    >
      GYM<br />DECODED
    </component>
    <p class="desktop-sidebar__note">{{ tagline }}</p>

    <nav class="desktop-sidebar__nav" aria-label="Hlavní navigace">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        class="desktop-sidebar__item"
        :class="[
          active === item.id ? 'desktop-sidebar__item--active text-body-sm-semibold' : 'text-body-sm',
          { 'desktop-sidebar__item--compact': item.compact },
        ]"
        :aria-current="active === item.id ? 'page' : undefined"
        :data-section="item.id"
        @click="activate(item.id)"
      >
        <AppIcon :name="active === item.id ? item.icon : (item.inactiveIcon ?? item.icon)" :width="item.iconWidth" />
        <span class="desktop-sidebar__label">{{ item.label }}</span>
      </button>
    </nav>

    <p class="desktop-sidebar__note desktop-sidebar__footer">{{ footer }}</p>
  </aside>
</template>

<style scoped>
.desktop-sidebar {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--desktop-gap);
  width: 240px;
  height: 100%;
  padding: 32px 20px 24px;
  background: var(--desktop-surface);
}

.desktop-sidebar__brand {
  color: var(--desktop-primary);
  text-decoration: none;
  white-space: nowrap;
}

.desktop-sidebar__note {
  font: var(--font-weight-regular) 11px / var(--line-height-base) var(--font-family-base);
  color: var(--desktop-muted);
  white-space: nowrap;
}

.desktop-sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 200px;
}

.desktop-sidebar__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 48px;
  padding: 0 12px 0 14px;
  border: 0;
  border-radius: var(--desktop-radius);
  background: transparent;
  color: var(--desktop-muted);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.desktop-sidebar__item--compact {
  gap: var(--space-md);
  padding: 0 14px;
}

.desktop-sidebar__item--active {
  background: #e0edff;
  color: var(--desktop-primary);
}

.desktop-sidebar__brand:focus-visible,
.desktop-sidebar__item:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.desktop-sidebar__footer {
  margin-top: auto;
}
</style>
