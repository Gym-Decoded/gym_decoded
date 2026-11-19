<script setup lang="ts">
/** A `role="tab"`; place it inside a `role="tablist"` (see CommunityTabList). */
withDefaults(
  defineProps<{
    label?: string
    active?: boolean
    /** `md` is the 38px add-friend tab, `sm` the 36px tab of the overview and request tab lists. */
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
    {{ label }}
  </button>
</template>

<style scoped>
.community-search-tab {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0 var(--space-md);
  border: 0;
  background: var(--color-white);
  color: var(--color-primary-900);
  white-space: nowrap;
  cursor: pointer;
}

.community-search-tab--md {
  height: 38px;
  border-radius: var(--radius-lg);
}

.community-search-tab--sm {
  height: 36px;
  border-radius: 12px;
}

.community-search-tab--active {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.community-search-tab:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
