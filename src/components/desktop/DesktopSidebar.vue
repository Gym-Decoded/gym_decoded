<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from '../base/AppIcon.vue'
import { SECTIONS, SIDEBAR_SECTIONS, type SidebarSection } from '../../router/sections'

withDefaults(
  defineProps<{
    modelValue?: SidebarSection
    homeTo?: string
    tagline?: string
    footer?: string
  }>(),
  {
    modelValue: 'diary',
    tagline: 'Tvůj prostor pro pokrok',
    footer: 'Každý den o krok dál.',
  },
)

const items = SIDEBAR_SECTIONS.map((id) => ({ id, ...SECTIONS[id] }))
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
      <template v-for="item in items" :key="item.id">
        <a
          v-if="item.external"
          :href="item.path"
          class="desktop-sidebar__item text-body-sm"
          :class="{ 'desktop-sidebar__item--compact': item.sidebar.compact }"
          :data-section="item.id"
        >
          <AppIcon :name="item.sidebar.inactiveIcon ?? item.icon" :width="item.sidebar.iconWidth" />
          <span class="desktop-sidebar__label">{{ item.label }}</span>
        </a>
        <RouterLink v-else v-slot="{ href, navigate }" :to="item.path" custom>
          <a
            :href="href"
            class="desktop-sidebar__item"
            :class="[
              modelValue === item.id ? 'desktop-sidebar__item--active text-body-sm-semibold' : 'text-body-sm',
              { 'desktop-sidebar__item--compact': item.sidebar.compact },
            ]"
            :aria-current="modelValue === item.id ? 'page' : undefined"
            :data-section="item.id"
            @click="navigate"
          >
            <AppIcon :name="modelValue === item.id ? item.icon : (item.sidebar.inactiveIcon ?? item.icon)" :width="item.sidebar.iconWidth" />
            <span class="desktop-sidebar__label">{{ item.label }}</span>
          </a>
        </RouterLink>
      </template>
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
  background: var(--color-surface);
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
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.desktop-sidebar__item--compact {
  gap: var(--space-md);
  padding: 0 14px;
}

.desktop-sidebar__item--active {
  background: var(--color-pill);
  color: var(--desktop-primary);
}

.desktop-sidebar__footer {
  margin-top: auto;
}
</style>
