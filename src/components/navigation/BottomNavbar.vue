<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppIcon from '../base/AppIcon.vue'
import { BOTTOM_NAV_SECTIONS, SECTIONS, type BottomNavSection } from '../../router/sections'

withDefaults(defineProps<{ modelValue?: BottomNavSection }>(), { modelValue: 'diary' })

const items = BOTTOM_NAV_SECTIONS.map((id) => ({ id, ...SECTIONS[id] }))
</script>

<template>
  <nav class="bottom-navbar" aria-label="Hlavní navigace">
    <div class="bottom-navbar__items">
      <template v-for="item in items" :key="item.id">
        <a
          v-if="item.external"
          :href="item.path"
          class="bottom-navbar__item"
          :aria-label="item.label"
          :data-tab="item.id"
        >
          <AppIcon :name="item.inactiveIcon ?? item.icon" />
        </a>
        <RouterLink v-else v-slot="{ href, navigate }" :to="item.path" custom>
          <a
            :href="href"
            class="bottom-navbar__item"
            :class="{ 'bottom-navbar__item--active': modelValue === item.id }"
            :aria-label="item.label"
            :aria-current="modelValue === item.id ? 'page' : undefined"
            :data-tab="item.id"
            @click="navigate"
          >
            <AppIcon :name="modelValue === item.id ? item.icon : (item.inactiveIcon ?? item.icon)" />
          </a>
        </RouterLink>
      </template>
    </div>
  </nav>
</template>

<style scoped>
.bottom-navbar {
  width: 100%;
  padding: 6px var(--space-sm) calc(6px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-divider);
  background: var(--color-surface);
  box-shadow: 0 -4px 16px rgb(16 24 40 / 4%);
}

.bottom-navbar__items {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
}

.bottom-navbar__item {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 56px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
  color: var(--color-neutral-muted);
  text-decoration: none;
  cursor: pointer;
}

.bottom-navbar__item--active {
  color: var(--color-primary-main);
}
</style>
