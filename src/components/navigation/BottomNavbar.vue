<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'

export type BottomNavTab = 'diary' | 'workout' | 'statistics' | 'community'

const active = defineModel<BottomNavTab>({ default: 'diary' })

withDefaults(
  defineProps<{
    /** Accessible name of the central add button. */
    addLabel?: string
  }>(),
  { addLabel: 'Přidat' },
)

const emit = defineEmits<{ add: [event: MouseEvent] }>()

interface NavItem {
  id: BottomNavTab
  label: string
  icon: IconName
  inactiveIcon: IconName
}

const leadingItems: NavItem[] = [
  { id: 'diary', label: 'Deník', icon: 'house', inactiveIcon: 'house-inactive' },
  { id: 'workout', label: 'Trénink', icon: 'dumbbell', inactiveIcon: 'dumbbell-inactive' },
]

const trailingItems: NavItem[] = [
  { id: 'statistics', label: 'Statistiky', icon: 'chart', inactiveIcon: 'chart-inactive' },
  { id: 'community', label: 'Community', icon: 'community', inactiveIcon: 'community-inactive' },
]
</script>

<template>
  <nav class="bottom-navbar" aria-label="Hlavní navigace">
    <div class="bottom-navbar__items">
      <button
        v-for="item in leadingItems"
        :key="item.id"
        type="button"
        class="bottom-navbar__item"
        :class="{ 'bottom-navbar__item--active': active === item.id }"
        :aria-label="item.label"
        :aria-current="active === item.id ? 'page' : undefined"
        :data-tab="item.id"
        @click="active = item.id"
      >
        <AppIcon :name="active === item.id ? item.icon : item.inactiveIcon" />
      </button>

      <button type="button" class="bottom-navbar__add" :aria-label="addLabel" @click="emit('add', $event)">
        <AppIcon name="plus" />
      </button>

      <button
        v-for="item in trailingItems"
        :key="item.id"
        type="button"
        class="bottom-navbar__item"
        :class="{ 'bottom-navbar__item--active': active === item.id }"
        :aria-label="item.label"
        :aria-current="active === item.id ? 'page' : undefined"
        :data-tab="item.id"
        @click="active = item.id"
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

.bottom-navbar__item,
.bottom-navbar__add {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.bottom-navbar__item {
  border-radius: var(--radius-lg);
  color: var(--color-neutral-muted);
}

.bottom-navbar__item--active {
  color: var(--color-primary-main);
}

.bottom-navbar__add {
  border-radius: var(--radius-lg);
  background: var(--color-primary-main);
  color: var(--color-white);
}

.bottom-navbar__item:focus-visible,
.bottom-navbar__add:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
