<script setup lang="ts">
import CommunityBackButton from './CommunityBackButton.vue'
import type { CommunityPlatform } from './community'

withDefaults(
  defineProps<{
    title?: string
    platform?: CommunityPlatform
  }>(),
  { title: 'Přidat přítele', platform: 'mobile' },
)

const emit = defineEmits<{ back: [event: MouseEvent] }>()
</script>

<template>
  <header class="community-detail-header" :class="`community-detail-header--${platform}`">
    <CommunityBackButton @click="emit('back', $event)" />
    <h1
      class="community-detail-header__title"
      :class="platform === 'desktop' ? 'text-heading-md-d' : 'text-heading-sm-m'"
    >
      {{ title }}
    </h1>
  </header>
</template>

<style scoped>
.community-detail-header {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 48px;
}

.community-detail-header__title {
  flex: 1 0 0;
  min-width: 0;
  overflow: hidden;
  color: var(--color-primary-900);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
