<script setup lang="ts">
import StatisticsDropdown from './StatisticsDropdown.vue'
import { handleTablistKeydown } from './tablistKeyboard'

type StatisticsTab = 'weight' | 'nutrition' | 'exercises'

const TABS: { value: StatisticsTab; label: string }[] = [
  { value: 'weight', label: 'Váha' },
  { value: 'nutrition', label: 'Strava' },
  { value: 'exercises', label: 'Cviky' },
]
const VALUES = TABS.map((tab) => tab.value)

withDefaults(defineProps<{ label?: string; presentation?: 'dropdown' | 'tabs' }>(), {
  label: 'Statistiky',
  presentation: 'dropdown',
})

const active = defineModel<StatisticsTab>({ default: 'weight' })

function onKeydown(event: KeyboardEvent) {
  handleTablistKeydown(event, VALUES, active.value, (value) => (active.value = value))
}
</script>

<template>
  <StatisticsDropdown v-if="presentation === 'dropdown'" v-model="active" :label="label" :options="TABS" />
  <div v-else class="statistics-tabs" role="tablist" :aria-label="label" @keydown="onKeydown">
    <button
      v-for="tab in TABS"
      :key="tab.value"
      type="button"
      role="tab"
      class="statistics-tabs__tab text-body-sm-semibold"
      :class="{ 'statistics-tabs__tab--active': tab.value === active }"
      :aria-selected="tab.value === active"
      :tabindex="tab.value === active ? 0 : -1"
      @click="active = tab.value"
    >
      {{ tab.label }}
    </button>
  </div>
</template>

<style scoped>
.statistics-tabs {
  display: flex;
  gap: var(--space-sm);
  width: 100%;
  height: 44px;
  padding: var(--space-sm);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.statistics-tabs__tab {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  justify-content: center;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--color-neutral-muted);
  white-space: nowrap;
  cursor: pointer;
}

.statistics-tabs__tab--active {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.statistics-tabs__tab:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
