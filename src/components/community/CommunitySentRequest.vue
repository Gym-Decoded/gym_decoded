<script setup lang="ts">
import ShopSecondaryButton from '../shop/ShopSecondaryButton.vue'
import CommunityAccountIdentity from './CommunityAccountIdentity.vue'

withDefaults(
  defineProps<{
    name?: string
    handle?: string
    initials?: string
    avatarUrl?: string | null
    status?: string
    cancelLabel?: string
    /** Disables the cancel action, e.g. while the request is being withdrawn. */
    busy?: boolean
  }>(),
  {
    name: 'Nela Březová',
    handle: '@nelabrezova',
    initials: 'NB',
    status: 'Čeká na přijetí',
    cancelLabel: 'Zrušit žádost',
    busy: false,
  },
)

const emit = defineEmits<{ cancel: [event: MouseEvent] }>()
</script>

<template>
  <article class="community-sent-request" :aria-label="`Odeslaná žádost: ${name}`" :aria-busy="busy || undefined">
    <CommunityAccountIdentity class="community-sent-request__identity" :name="name" :handle="handle" :initials="initials" :avatar-url="avatarUrl" />
    <div class="community-sent-request__footer">
      <p class="community-sent-request__status text-body-sm-semibold">{{ status }}</p>
      <ShopSecondaryButton
        class="community-sent-request__cancel"
        :label="cancelLabel"
        :disabled="busy"
        @click="emit('cancel', $event)"
      />
    </div>
  </article>
</template>

<style scoped>
.community-sent-request {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding-bottom: 6px;
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.community-sent-request__identity {
  height: 66px;
}

.community-sent-request__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  height: 54px;
  padding: 0 14px;
}

.community-sent-request__status {
  min-width: 0;
  overflow: hidden;
  color: var(--color-primary-900);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Figma sizes the shared secondary button to 144×40 here. */
.community-sent-request__footer .community-sent-request__cancel {
  flex-shrink: 0;
  width: 144px;
  height: 40px;
}
</style>
