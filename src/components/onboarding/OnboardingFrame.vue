<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import backIcon from '../../assets/auth/chevron-auth.svg'
import lightBackIcon from '../../assets/onboarding/back-light.svg'

const props = defineProps<{
  title: string
  /** 1-based position in the progress bar; null hides the progress. */
  position: number | null
  total: number
  /** Line breaks (`\n`) apply on narrow screens only. */
  heading: string
  lead?: string
  illustration?: string
  /** Illustrated interstitial on the primary colour. */
  blue?: boolean
  busy?: boolean
  sliding?: boolean
  /** Moves the focus to the heading once the step is shown, i.e. after the user changed steps. */
  focusHeading?: boolean
}>()
const emit = defineEmits<{ submit: []; back: [] }>()

const lines = computed(() => props.heading.split('\n'))
const headingElement = useTemplateRef<HTMLElement>('headingElement')
onMounted(() => {
  if (props.focusHeading) headingElement.value?.focus({ preventScroll: true })
})
</script>

<template>
  <form class="onboarding-frame" :class="{ 'onboarding-frame--blue': blue }" novalidate @submit.prevent="emit('submit')">
    <header class="onboarding__header">
      <p class="text-body-sm-semibold">{{ title }}</p>
      <p v-if="position" class="onboarding__muted text-body-xs" aria-hidden="true">{{ position }} / {{ total }}</p>
    </header>
    <div
      v-if="position"
      class="onboarding__progress"
      role="progressbar"
      aria-label="Průběh úvodního nastavení"
      aria-valuemin="0"
      :aria-valuemax="total"
      :aria-valuenow="position"
    >
      <span v-for="part in total" :key="part" :class="{ 'is-filled': part <= position }" />
    </div>

    <div class="onboarding__scroll">
      <fieldset class="onboarding__content" :class="{ 'onboarding__content--centered': blue }" :disabled="busy">
        <div v-if="illustration" class="onboarding__illustration"><img :src="illustration" alt="" width="220" height="190" /></div>
        <h1 ref="headingElement" tabindex="-1" class="text-heading-sm-m">
          <template v-for="(line, i) in lines" :key="i"><br v-if="i" />{{ i ? ` ${line}` : line }}</template>
        </h1>
        <p v-if="lead" class="onboarding__muted text-body-sm">{{ lead }}</p>
        <slot />
      </fieldset>
    </div>

    <div class="onboarding__navigation">
      <button type="button" class="onboarding__back" aria-label="Zpět" :disabled="busy || sliding" @click="emit('back')">
        <img :src="blue ? lightBackIcon : backIcon" alt="" width="20" height="20" />
      </button>
      <slot name="actions" />
    </div>
  </form>
</template>

<style scoped>
.onboarding-frame {
  --onboarding-ink: var(--color-primary-900);
  --onboarding-muted: var(--color-neutral-muted);
  --onboarding-track: var(--color-neutral-main);
  --onboarding-filled: var(--color-primary-main);
  --onboarding-back: var(--color-neutral-100);
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  min-width: 0;
  height: 100dvh;
  min-height: 300px;
  padding-block: var(--space-2xl) max(var(--space-xl), env(safe-area-inset-bottom));
  padding-inline: max(var(--space-xl), calc((100% - var(--desktop-content-width)) / 2));
  background: var(--color-neutral-200);
}

.onboarding-frame--blue {
  --onboarding-ink: var(--color-white);
  --onboarding-muted: var(--color-white);
  --onboarding-track: var(--color-primary-400);
  --onboarding-filled: var(--color-white);
  --onboarding-back: var(--color-primary-700);
  color: var(--color-white);
  background: var(--color-primary-main);
}

.onboarding__header {
  display: flex;
  flex: 0 0 24px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--onboarding-ink);
}

.onboarding__muted {
  color: var(--onboarding-muted);
}

.onboarding__progress {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3px;
  flex: 0 0 4px;
}

.onboarding__progress span {
  border-radius: var(--radius-full);
  background: var(--onboarding-track);
}

.onboarding__progress .is-filled {
  background: var(--onboarding-filled);
}

.onboarding__scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  /* Leave space for focus outlines without moving the content out of alignment. */
  margin: calc(-1 * var(--space-sm));
  padding: var(--space-sm);
  scroll-padding: var(--space-sm);
  overflow: auto;
  scrollbar-width: none;
}

.onboarding__content {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: var(--space-lg);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.onboarding__content--centered {
  margin-block: auto;
}

.onboarding__content h1:focus {
  outline: none;
}

.onboarding__illustration {
  display: grid;
  place-items: center;
  height: 220px;
}

.onboarding__navigation {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}

.onboarding__navigation :deep(.auth-button),
.onboarding__content :deep(.auth-button) {
  min-width: 0;
  white-space: normal;
}

.onboarding__back {
  display: grid;
  flex: 0 0 48px;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--onboarding-back);
  cursor: pointer;
}

.onboarding__back:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.onboarding__back:focus-visible {
  outline: 2px solid var(--onboarding-filled);
  outline-offset: 2px;
}

@media (min-width: 768px) {
  .onboarding__content h1 br {
    display: none;
  }
}
</style>
