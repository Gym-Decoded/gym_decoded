<script setup lang="ts">
import CommunityNotificationBadge from './CommunityNotificationBadge.vue'

/** A `role="option"` row; place it inside a `role="listbox"` (see CommunityRequestSwitcher). */
withDefaults(
  defineProps<{
    label?: string
    /** Number of requests; the badge is hidden when 0. */
    count?: number
    selected?: boolean
  }>(),
  { label: 'Přijaté', count: 2, selected: false },
)

const emit = defineEmits<{ select: [] }>()

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  emit('select')
}
</script>

<template>
  <li
    role="option"
    class="community-request-option"
    :aria-selected="selected"
    tabindex="-1"
    @click="emit('select')"
    @keydown="onKeydown"
  >
    <span class="community-request-option__label text-body-sm-semibold">{{ label }}</span>
    <CommunityNotificationBadge v-if="count > 0" :count="count" />
  </li>
</template>

<style scoped>
.community-request-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  width: 100%;
  height: 44px;
  padding: 0 var(--space-lg);
  background: var(--color-white);
  color: var(--color-black-800);
  list-style: none;
  cursor: pointer;
}

.community-request-option:hover {
  background: var(--color-neutral-100);
}

.community-request-option:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

.community-request-option__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
