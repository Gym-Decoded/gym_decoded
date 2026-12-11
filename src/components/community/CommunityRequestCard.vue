<script setup lang="ts">
import UserAvatar from '../app/UserAvatar.vue'

withDefaults(
  defineProps<{
    name: string
    subtitle: string
    avatarUrl?: string | null
    acceptLabel?: string
    declineLabel?: string
    /** Disables both actions, e.g. while the response is being sent. */
    busy?: boolean
  }>(),
  {
    acceptLabel: 'Přijmout',
    declineLabel: 'Odmítnout',
    busy: false,
  },
)

const emit = defineEmits<{
  accept: [event: MouseEvent]
  decline: [event: MouseEvent]
}>()
</script>

<template>
  <article class="community-request-card" :aria-label="`Žádost o přátelství: ${name}`" :aria-busy="busy || undefined">
    <div class="community-request-card__identity">
      <UserAvatar :src="avatarUrl" :name="name" />
      <div class="community-request-card__text">
        <h3 class="community-request-card__name text-body-md-semibold">{{ name }}</h3>
        <p class="community-request-card__subtitle text-body-xs">{{ subtitle }}</p>
      </div>
    </div>
    <div class="community-request-card__actions">
      <button
        type="button"
        class="community-request-card__button community-request-card__button--accept text-body-sm-semibold"
        :disabled="busy"
        @click="emit('accept', $event)"
      >
        {{ acceptLabel }}
      </button>
      <button
        type="button"
        class="community-request-card__button community-request-card__button--decline text-body-sm-semibold"
        :disabled="busy"
        @click="emit('decline', $event)"
      >
        {{ declineLabel }}
      </button>
    </div>
  </article>
</template>

<style scoped>
.community-request-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.community-request-card__identity {
  display: flex;
  flex: 1 1 240px;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.community-request-card__text {
  min-width: 0;
}

.community-request-card__name {
  color: var(--color-black-800);
}

.community-request-card__subtitle {
  color: var(--color-neutral-strong);
}

.community-request-card__name,
.community-request-card__subtitle {
  max-width: 100%;
  overflow-wrap: anywhere;
}

.community-request-card__actions {
  display: flex;
  flex: 1 1 220px;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-md);
}

.community-request-card__button {
  display: flex;
  flex: 1 0 auto;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 44px;
  padding: 0 var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  white-space: nowrap;
  cursor: pointer;
}

.community-request-card__button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.community-request-card__button--accept {
  background: var(--color-primary-main);
  color: var(--color-on-primary);
}

.community-request-card__button--accept:hover:not(:disabled) {
  background: var(--color-brand-700);
}

.community-request-card__button--decline {
  background: var(--color-neutral-200);
  color: var(--color-black-800);
}

.community-request-card__button--decline:hover:not(:disabled) {
  background: var(--color-neutral-300);
}
</style>
