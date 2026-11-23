<script setup lang="ts">
import CommunityMySharingButton from './CommunityMySharingButton.vue'
import type { CommunityPlatform } from './community'

withDefaults(
  defineProps<{
    title?: string
    platform?: CommunityPlatform
  }>(),
  { title: 'Community', platform: 'mobile' },
)

const emit = defineEmits<{
  sharing: [event: MouseEvent]
}>()
</script>

<template>
  <header class="community-overview-header" :class="`community-overview-header--${platform}`">
    <h1
      class="community-overview-header__title"
      :class="platform === 'desktop' ? 'text-heading-md-d' : 'text-heading-sm-m'"
    >
      {{ title }}
    </h1>
    <CommunityMySharingButton @click="emit('sharing', $event)" />
  </header>
</template>

<style scoped>
.community-overview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  width: 100%;
}

.community-overview-header--mobile {
  height: 40px;
}

.community-overview-header--desktop {
  height: 44px;
}

.community-overview-header__title {
  min-width: 0;
  overflow: hidden;
  color: var(--color-primary-900);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
