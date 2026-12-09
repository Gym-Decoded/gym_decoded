<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import backIcon from '../../assets/auth/chevron-auth.svg'
import lightBackIcon from '../../assets/onboarding/back-light.svg'

const props = defineProps<{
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
    <!-- Room for OnboardingProgress, which stays in place while the steps slide underneath. -->
    <div class="onboarding__progress-space" aria-hidden="true" />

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
        <img :class="{ 'theme-icon': !blue }" :src="blue ? lightBackIcon : backIcon" alt="" width="20" height="20" />
      </button>
      <slot name="actions" />
    </div>
  </form>
</template>

<style scoped>
.onboarding-frame {
  --onboarding-ink: var(--color-primary-900);
  --onboarding-muted: var(--color-neutral-muted);
  --onboarding-filled: var(--color-primary-main);
  --onboarding-back: var(--color-neutral-100);
  --onboarding-back-hover: var(--color-white);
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
  --onboarding-muted: var(--color-on-primary);
  --onboarding-filled: var(--color-on-primary);
  --onboarding-back: var(--color-brand-700);
  --onboarding-back-hover: var(--color-brand-800);
  color: var(--color-on-primary);
  background: var(--color-primary-main);
}

/* Header (24px) + gap (20px) + bar (4px) of OnboardingProgress. */
.onboarding__progress-space {
  flex: 0 0 48px;
}

.onboarding__muted {
  color: var(--onboarding-muted);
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

.onboarding__back:not(:disabled):hover {
  background: var(--onboarding-back-hover);
}

.onboarding__back:not(:disabled):active {
  transform: scale(0.94);
}

.onboarding__back:focus-visible {
  outline: 2px solid var(--onboarding-filled);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: no-preference) {
  .onboarding__back {
    transition: background-color 160ms ease, transform 120ms ease;
  }

  .onboarding__illustration img {
    animation: onboarding-pop 520ms 120ms cubic-bezier(.34, 1.4, .64, 1) backwards;
  }
}

@keyframes onboarding-pop {
  from {
    opacity: 0;
    transform: scale(0.9);
  }
}

@media (min-width: 768px) {
  .onboarding__content h1 br {
    display: none;
  }
}
</style>
