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

withDefaults(defineProps<{ label?: string; presentation?: 'dropdown' | 'tabs'; idPrefix?: string }>(), {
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
  <div
    v-else
    class="statistics-tabs"
    role="tablist"
    :aria-label="label"
    :style="{ '--tab-index': VALUES.indexOf(active), '--tab-count': TABS.length }"
    @keydown="onKeydown"
  >
    <button
      v-for="tab in TABS"
      :key="tab.value"
      :id="idPrefix && `${idPrefix}-tab-${tab.value}`"
      type="button"
      role="tab"
      class="statistics-tabs__tab text-body-sm-semibold"
      :class="{ 'statistics-tabs__tab--active': tab.value === active }"
      :aria-selected="tab.value === active"
      :aria-controls="idPrefix && `${idPrefix}-panel`"
      :tabindex="tab.value === active ? 0 : -1"
      @click="active = tab.value"
    >
      {{ tab.label }}
    </button>
  </div>
</template>

<style scoped>
.statistics-tabs {
  --tab-gap: var(--space-sm);

  position: relative;
  isolation: isolate;
  display: flex;
  gap: var(--tab-gap);
  width: 100%;
  height: 44px;
  padding: var(--tab-gap);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.statistics-tabs::before {
  position: absolute;
  z-index: -1;
  inset: var(--tab-gap) auto var(--tab-gap) var(--tab-gap);
  width: calc((100% - (var(--tab-count) + 1) * var(--tab-gap)) / var(--tab-count));
  border-radius: var(--tab-radius, 12px);
  background: var(--tab-indicator, var(--color-primary-main));
  transform: translateX(calc(var(--tab-index) * (100% + var(--tab-gap))));
  content: '';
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
  border-radius: var(--tab-radius, 12px);
  background: transparent;
  color: var(--tab-color, var(--color-neutral-muted));
  white-space: nowrap;
  cursor: pointer;
}

.statistics-tabs__tab--active {
  color: var(--tab-active-color, var(--color-on-primary));
}

@media (prefers-reduced-motion: no-preference) {
  .statistics-tabs::before {
    transition: transform 230ms cubic-bezier(0.2, 0.75, 0.3, 1);
  }
}
</style>
