<script setup lang="ts" generic="T extends string">
import { handleTablistKeydown } from '../statistics/tablistKeyboard'
import CommunitySearchTab from './CommunitySearchTab.vue'
import type { IconName } from '../base/icons'

/** Shared segmented tablist behind CommunityAddMethodTabs and CommunityOverviewTabs. */
const props = withDefaults(
  defineProps<{
    tabs: readonly { value: T; label: string; icon?: IconName }[]
    label: string
    size?: 'md' | 'sm'
    panelId?: string
  }>(),
  { size: 'md' },
)

const active = defineModel<T>({ required: true })

function onKeydown(event: KeyboardEvent) {
  handleTablistKeydown(
    event,
    props.tabs.map((tab) => tab.value),
    active.value,
    (value) => (active.value = value),
  )
}
</script>

<template>
  <div
    class="community-tab-list"
    role="tablist"
    :aria-label="label"
    @keydown="onKeydown"
  >
    <CommunitySearchTab
      v-for="tab in tabs"
      :key="tab.value"
      :id="panelId ? `${panelId}-tab-${tab.value}` : undefined"
      :aria-controls="panelId"
      :label="tab.label"
      :icon="tab.icon"
      :data-tab="tab.value"
      :size="size"
      :active="tab.value === active"
      @click="active = tab.value"
    />
  </div>
</template>

<style scoped>
.community-tab-list {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  padding: var(--space-sm);
  background: var(--color-neutral-200);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
}
</style>
