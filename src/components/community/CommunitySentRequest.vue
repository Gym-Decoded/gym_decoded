<script setup lang="ts">
import AppSecondaryButton from '../app/AppSecondaryButton.vue'
import CommunityAccountIdentity from './CommunityAccountIdentity.vue'

withDefaults(
  defineProps<{
    name: string
    handle: string
    avatarUrl?: string | null
    status?: string
    cancelLabel?: string
    /** Disables the cancel action, e.g. while the request is being withdrawn. */
    busy?: boolean
  }>(),
  {
    status: 'Čeká na přijetí',
    cancelLabel: 'Zrušit žádost',
    busy: false,
  },
)

const emit = defineEmits<{ cancel: [event: MouseEvent] }>()
</script>

<template>
  <article class="community-sent-request" :aria-label="`Odeslaná žádost: ${name}`" :aria-busy="busy || undefined">
    <CommunityAccountIdentity class="community-sent-request__identity" :name="name" :handle="handle" :avatar-url="avatarUrl" />
    <div class="community-sent-request__footer">
      <p class="community-sent-request__status text-body-sm-semibold">{{ status }}</p>
      <AppSecondaryButton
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
  padding-bottom: var(--space-md);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.community-sent-request__identity {
  height: 66px;
}

.community-sent-request__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  min-height: 54px;
  padding: 0 var(--space-lg);
}

.community-sent-request__status {
  min-width: 0;
  color: var(--color-neutral-strong);
}

.community-sent-request__footer .community-sent-request__cancel {
  flex-shrink: 0;
  width: auto;
  min-height: 44px;
}
</style>
