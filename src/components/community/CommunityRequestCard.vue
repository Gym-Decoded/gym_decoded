<script setup lang="ts">
import UserAvatar from '../app/UserAvatar.vue'

withDefaults(
  defineProps<{
    name?: string
    subtitle?: string
    avatarUrl?: string | null
    acceptLabel?: string
    declineLabel?: string
    /** Disables both actions, e.g. while the response is being sent. */
    busy?: boolean
  }>(),
  {
    name: 'Tereza Svobodová',
    subtitle: '@terezas • žádost před 2 hodinami',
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
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.community-request-card__identity {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
}

.community-request-card__text {
  min-width: 0;
}

.community-request-card__name {
  color: var(--color-neutral-900);
}

.community-request-card__subtitle {
  color: var(--color-neutral-muted);
}

.community-request-card__name,
.community-request-card__subtitle {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.community-request-card__actions {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
  width: 100%;
  height: 40px;
}

.community-request-card__button {
  display: flex;
  flex: 1 0 0;
  align-items: center;
  justify-content: center;
  min-width: 0;
  height: 36px;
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

.community-request-card__button:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.community-request-card__button--accept {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.community-request-card__button--decline {
  background: var(--color-neutral-100);
  color: var(--color-primary-900);
}
</style>
