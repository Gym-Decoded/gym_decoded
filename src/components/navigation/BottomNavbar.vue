<script lang="ts">
import type { IconName } from '../base/icons'

export type BottomNavTab = 'diary' | 'workout' | 'shop' | 'statistics' | 'community'

interface NavItem {
  id: BottomNavTab
  label: string
  icon: IconName
  inactiveIcon: IconName
}

export const bottomNavItems: readonly NavItem[] = [
  { id: 'diary', label: 'Deník', icon: 'house', inactiveIcon: 'house-inactive' },
  { id: 'workout', label: 'Trénink', icon: 'dumbbell', inactiveIcon: 'dumbbell-inactive' },
  { id: 'shop', label: 'Obchod', icon: 'cart', inactiveIcon: 'cart-inactive' },
  { id: 'statistics', label: 'Statistiky', icon: 'chart', inactiveIcon: 'chart-inactive' },
  { id: 'community', label: 'Community', icon: 'community', inactiveIcon: 'community-inactive' },
]
</script>

<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

const active = defineModel<BottomNavTab>({ default: 'diary' })

/** Fired on every activation, including the already active tab (e.g. to return to its start page). */
const emit = defineEmits<{ select: [tab: BottomNavTab] }>()

function activate(tab: BottomNavTab) {
  active.value = tab
  emit('select', tab)
}
</script>

<template>
  <nav class="bottom-navbar" aria-label="Hlavní navigace">
    <div class="bottom-navbar__items">
      <button
        v-for="item in bottomNavItems"
        :key="item.id"
        type="button"
        class="bottom-navbar__item"
        :class="{ 'bottom-navbar__item--active': active === item.id }"
        :aria-label="item.label"
        :aria-current="active === item.id ? 'page' : undefined"
        :data-tab="item.id"
        @click="activate(item.id)"
      >
        <AppIcon :name="active === item.id ? item.icon : item.inactiveIcon" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.bottom-navbar {
  width: 100%;
  height: 88px;
  padding: var(--space-lg);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: var(--color-neutral-100);
}

.bottom-navbar__items {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
}

.bottom-navbar__item {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
  color: var(--color-neutral-muted);
  cursor: pointer;
}

.bottom-navbar__item--active {
  color: var(--color-primary-main);
}

.bottom-navbar__item:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
