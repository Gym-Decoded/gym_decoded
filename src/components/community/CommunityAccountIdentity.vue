<script setup lang="ts">
withDefaults(
  defineProps<{
    name?: string
    handle?: string
    initials?: string
  }>(),
  { name: 'Nela Březová', handle: '@nelabrezova', initials: 'NB' },
)
</script>

<template>
  <div class="community-account-identity">
    <span class="community-account-identity__avatar text-body-sm-semibold" aria-hidden="true">{{ initials }}</span>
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

.community-account-identity__avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-full);
  background: var(--color-primary-100);
  color: var(--color-primary-900);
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
