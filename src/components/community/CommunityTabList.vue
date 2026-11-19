<script setup lang="ts" generic="T extends string">
import { handleTablistKeydown } from '../statistics/tablistKeyboard'
import CommunitySearchTab from './CommunitySearchTab.vue'

/** Shared segmented tablist behind CommunityAddMethodTabs, CommunityOverviewTabs and CommunityRequestTabs. */
const props = withDefaults(
  defineProps<{
    tabs: readonly { value: T; label: string }[]
    label: string
    size?: 'md' | 'sm'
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
    :class="`community-tab-list--${size}`"
    role="tablist"
    :aria-label="label"
    @keydown="onKeydown"
  >
    <CommunitySearchTab
      v-for="tab in tabs"
      :key="tab.value"
      :label="tab.label"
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
  width: 100%;
  padding: var(--space-sm);
  background: var(--color-neutral-200);
}

.community-tab-list--md {
  gap: var(--space-sm);
  height: 46px;
  border-radius: var(--radius-lg);
}

.community-tab-list--sm {
  gap: var(--space-md);
  height: 44px;
  border-radius: 12px;
}
</style>
