<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'

const CONTENT = {
  info: {
    icon: 'search-24',
    title: 'Nikoho jsme nenašli',
    description: 'Zkontroluj uživatelské jméno nebo požádej druhého člověka o QR kód.',
  },
  confirmation: {
    icon: 'check-thin',
    title: 'Nele jsme poslali žádost.',
    description: 'Až ji přijme, objeví se ve tvém seznamu přátel.',
  },
} as const

const props = withDefaults(
  defineProps<{
    /** `info` is an empty/neutral result, `confirmation` a completed action (larger title, check icon). */
    type?: 'info' | 'confirmation'
    title?: string
    description?: string
  }>(),
  { type: 'info', title: undefined, description: undefined },
)

const content = computed(() => CONTENT[props.type])
</script>

<template>
  <div class="community-status-card" :class="`community-status-card--${type}`" role="status">
    <span class="community-status-card__badge">
      <AppIcon :name="content.icon" />
    </span>
    <h3
      class="community-status-card__title"
      :class="type === 'confirmation' ? 'text-body-lg-semibold' : 'text-body-md-semibold'"
    >
      {{ title ?? content.title }}
    </h3>
    <p class="community-status-card__description text-body-sm">{{ description ?? content.description }}</p>
  </div>
</template>

<style scoped>
.community-status-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.community-status-card__badge {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: var(--radius-lg);
  background: var(--color-primary-100);
  color: var(--color-primary-900);
}

.community-status-card__title {
  color: var(--color-primary-900);
}

.community-status-card__description {
  color: var(--color-neutral-900);
}
</style>
