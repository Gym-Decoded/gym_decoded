<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'

/** A `role="tab"`; place it inside a `role="tablist"` (see CommunityTabList). */
withDefaults(
  defineProps<{
    label?: string
    icon?: IconName
    active?: boolean
    /** `md` gives the main add-friend options a little more height. */
    size?: 'md' | 'sm'
  }>(),
  { label: 'Vyhledat', active: false, size: 'md' },
)

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button
    type="button"
    role="tab"
    class="community-search-tab text-body-sm-semibold"
    :class="[`community-search-tab--${size}`, { 'community-search-tab--active': active }]"
    :aria-selected="active"
    :tabindex="active ? 0 : -1"
    @click="emit('click', $event)"
  >
    <AppIcon v-if="icon" :name="icon" :width="16" />
    {{ label }}
  </button>
</template>

<style scoped>
.community-search-tab {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  min-width: 0;
  padding: 0 var(--space-md);
  border: 0;
  border-radius: calc(var(--radius-lg) - var(--space-sm));
  background: transparent;
  color: var(--color-neutral-strong);
  white-space: nowrap;
  cursor: pointer;
}

.community-search-tab--md {
  min-height: 46px;
}

.community-search-tab--sm {
  min-height: 44px;
}

.community-search-tab--active {
  background: var(--color-surface);
  color: var(--color-primary-700);
  box-shadow: var(--shadow-card);
}

.community-search-tab:hover:not(.community-search-tab--active) {
  color: var(--color-primary-700);
}

@media (prefers-reduced-motion: no-preference) {
  .community-search-tab {
    transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease;
  }
}
</style>
