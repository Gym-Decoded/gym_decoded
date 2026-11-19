<script setup lang="ts">
import CommunityAddButton from './CommunityAddButton.vue'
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
  add: [event: MouseEvent]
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
    <div class="community-overview-header__actions">
      <CommunityAddButton
        class="community-overview-header__add"
        :label="platform === 'desktop' ? 'Přidat přítele' : 'Přidat'"
        @click="emit('add', $event)"
      />
      <CommunityMySharingButton @click="emit('sharing', $event)" />
    </div>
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

.community-overview-header__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
}

.community-overview-header--mobile .community-overview-header__actions {
  gap: 7px;
}

.community-overview-header--desktop .community-overview-header__actions {
  gap: 12px;
}

.community-overview-header--desktop .community-overview-header__add {
  min-width: 144px;
}
</style>
