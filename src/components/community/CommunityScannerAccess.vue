<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'

const CONTENT = {
  camera: {
    icon: 'camera',
    title: 'Povol přístup k fotoaparátu',
    description: 'Fotoaparát se použije ke čtení kódu. Snímek se neukládá ani neodesílá.',
    action: 'Povolit fotoaparát',
  },
  image: {
    icon: 'qr-code',
    title: 'Vyber obrázek s QR kódem',
    description: 'Obrázek se použije ke čtení kódu. Neukládá se ani neodesílá.',
    action: 'Vybrat obrázek',
  },
} as const

const props = withDefaults(
  defineProps<{
    /** Where the QR code is read from. */
    source?: 'camera' | 'image'
    title?: string
    description?: string
    /** Accessible name of the scanner preview button. */
    actionLabel?: string
  }>(),
  { source: 'camera', title: undefined, description: undefined, actionLabel: undefined },
)

const emit = defineEmits<{ activate: [event: MouseEvent] }>()

const content = computed(() => CONTENT[props.source])
</script>

<template>
  <section class="community-scanner-access" :class="`community-scanner-access--${source}`" :aria-label="title ?? content.title">
    <span class="community-scanner-access__badge">
      <AppIcon :name="content.icon" />
    </span>
    <h3 class="community-scanner-access__title text-body-md-semibold">{{ title ?? content.title }}</h3>
    <p class="community-scanner-access__description text-body-sm">{{ description ?? content.description }}</p>
    <button
      type="button"
      class="community-scanner-access__preview"
      :aria-label="actionLabel ?? content.action"
      @click="emit('activate', $event)"
    >
      <AppIcon name="scan-frame" />
    </button>
  </section>
</template>

<style scoped>
.community-scanner-access {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.community-scanner-access__badge {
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

.community-scanner-access__title {
  color: var(--color-primary-900);
}

.community-scanner-access__description {
  color: var(--color-neutral-900);
}

.community-scanner-access__preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-primary-100);
  color: var(--color-primary-900);
  cursor: pointer;
}

.community-scanner-access--camera .community-scanner-access__preview {
  height: 152px;
}

.community-scanner-access--image .community-scanner-access__preview {
  height: 128px;
}

.community-scanner-access__preview:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
