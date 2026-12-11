<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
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
    <div class="community-overview-header__art" aria-hidden="true">
      <AppIcon name="community" :width="64" />
    </div>
    <div class="community-overview-header__content">
      <h1 class="community-overview-header__title">{{ title }}</h1>
      <p v-if="$slots.default" class="community-overview-header__intro text-body-sm"><slot /></p>
      <div class="community-overview-header__actions">
        <slot name="primary" />
        <CommunityMySharingButton @click="emit('sharing', $event)" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.community-overview-header {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: clamp(var(--space-lg), 5vw, var(--space-2xl));
  border-radius: var(--radius-lg);
  background: linear-gradient(115deg, var(--color-brand-900) 15%, var(--color-brand-700));
  color: var(--color-on-primary);
}

.community-overview-header__content {
  display: grid;
  justify-items: start;
  gap: var(--space-md);
}

.community-overview-header__title {
  font-size: var(--font-size-heading-mobile-md);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.035em;
}

.community-overview-header--desktop .community-overview-header__title {
  font-size: var(--font-size-heading-desktop-md);
}

.community-overview-header__intro {
  max-width: 28ch;
  color: var(--color-brand-100);
  line-height: 1.5;
}

.community-overview-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-md);
  margin-top: var(--space-md);
}

.community-overview-header__actions :deep(.community-my-sharing-button) {
  min-width: 0;
  min-height: 44px;
  border: 1px solid color-mix(in srgb, var(--color-on-primary) 40%, transparent);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--color-on-primary) 8%, transparent);
  color: inherit;
}

.community-overview-header__actions :deep(.community-my-sharing-button:hover) {
  background: color-mix(in srgb, var(--color-on-primary) 16%, transparent);
}

.community-overview-header__actions :deep(:focus-visible) {
  outline-color: var(--color-on-primary);
}

.community-overview-header__art {
  position: absolute;
  z-index: -1;
  top: 44%;
  right: clamp(-52px, calc(18vw - 112px), 0px);
  display: grid;
  place-items: center;
  width: 196px;
  aspect-ratio: 1;
  border: 1px solid currentColor;
  border-radius: var(--radius-full);
  color: color-mix(in srgb, var(--color-brand-100) 26%, transparent);
  transform: translateY(-50%);
}

.community-overview-header__art::before,
.community-overview-header__art::after {
  position: absolute;
  inset: var(--space-xl);
  border: inherit;
  border-radius: inherit;
  content: '';
}

.community-overview-header__art::after {
  inset: calc(-1 * var(--space-xl));
  opacity: 0.62;
}

@media (min-width: 600px) {
  .community-overview-header__title {
    font-size: var(--font-size-heading-desktop-md);
  }

  .community-overview-header__art {
    top: 50%;
    right: var(--space-3xl);
  }
}

@media (max-width: 360px) {
  .community-overview-header__art {
    opacity: 0.54;
  }
}
</style>
