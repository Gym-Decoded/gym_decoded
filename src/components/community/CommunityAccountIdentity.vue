<script setup lang="ts">
import UserAvatar from '../app/UserAvatar.vue'

withDefaults(
  defineProps<{
    name?: string
    handle?: string
    initials?: string
    avatarUrl?: string | null
  }>(),
  { name: 'Nela Březová', handle: '@nelabrezova', initials: 'NB' },
)
</script>

<template>
  <div class="community-account-identity">
    <UserAvatar :src="avatarUrl" :initials="initials" :size="44" />
    <div class="community-account-identity__account">
      <p class="community-account-identity__name text-body-md-semibold">{{ name }}</p>
      <p class="community-account-identity__handle text-body-xs">{{ handle }}</p>
    </div>
  </div>
</template>

<style scoped>
.community-account-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 72px;
  padding: 0 14px;
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.community-account-identity__account {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  white-space: nowrap;
}

.community-account-identity__name,
.community-account-identity__handle {
  overflow: hidden;
  text-overflow: ellipsis;
}

.community-account-identity__name {
  color: var(--color-primary-900);
}

.community-account-identity__handle {
  color: var(--color-neutral-muted);
}
</style>
