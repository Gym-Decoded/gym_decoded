<script setup lang="ts">
import BrandHorizontal from '../brand/BrandHorizontal.vue'
import OnboardingPhoto, { type OnboardingPhotoName } from '../onboarding/OnboardingPhoto.vue'

withDefaults(
  defineProps<{
    /** `welcome` lets the mobile photo carousel run edge to edge (Účet / Vítej). */
    variant?: 'form' | 'welcome'
    /** Photo of the desktop brand panel; changing it cross-fades to the new one. */
    photo?: OnboardingPhotoName
  }>(),
  { variant: 'form', photo: 'gym' },
)
</script>

<template>
  <div class="auth-layout" :class="`auth-layout--${variant}`">
    <aside class="auth-layout__brand" aria-label="Gym Decoded">
      <Transition name="auth-layout-photo">
        <OnboardingPhoto :key="photo" class="auth-layout__photo" :photo="photo" alt="" />
      </Transition>
      <BrandHorizontal class="auth-layout__logo" :size="40" color="inverse" />
      <div class="auth-layout__story">
        <div class="auth-layout__chip" aria-hidden="true">
          <span class="auth-layout__chip-head">
            <span>Dnes</span>
            <strong>1 522 / 2 650 kcal</strong>
          </span>
          <span class="auth-layout__chip-bar"><span /></span>
          <span class="auth-layout__chip-macros">
            <span class="auth-layout__macro auth-layout__macro--protein">90 g</span>
            <span class="auth-layout__macro auth-layout__macro--carbs">160 g</span>
            <span class="auth-layout__macro auth-layout__macro--fats">58 g</span>
          </span>
        </div>
        <p class="auth-layout__tagline">Tvůj pokrok.<br />Každý den.</p>
        <p class="auth-layout__lead">Jídlo, trénink a statistiky na jednom místě.</p>
      </div>
    </aside>
    <main class="auth-layout__panel">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.auth-layout {
  display: flex;
  min-height: 100dvh;
  background:
    radial-gradient(120% 50% at 50% -12%, rgb(189 217 255 / 70%), transparent 70%),
    var(--color-neutral-200);
}

:root[data-theme='dark'] .auth-layout {
  background:
    radial-gradient(120% 50% at 50% -12%, rgb(1 103 238 / 22%), transparent 70%),
    var(--color-canvas);
}

.auth-layout__brand {
  display: none;
}

.auth-layout__panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-xl);
  width: 100%;
  max-width: 480px;
  margin-inline: auto;
  padding: var(--space-2xl);
}

.auth-layout--welcome .auth-layout__panel {
  align-items: center;
  gap: 0;
  max-width: none;
  padding: 88px 0 20px;
}

@media (max-width: 1023px) and (max-height: 851px) {
  .auth-layout--welcome .auth-layout__panel {
    padding-top: 40px;
  }
}

@media (max-width: 1023px) and (max-height: 699px) {
  .auth-layout__panel {
    gap: var(--space-lg);
    padding-block: var(--space-lg);
  }

  .auth-layout--welcome .auth-layout__panel {
    gap: 0;
    padding-block: var(--space-lg);
  }
}

@media (min-width: 1024px) {
  .auth-layout {
    height: 100dvh;
    min-height: 0;
    overflow: hidden;
  }

  .auth-layout__brand {
    position: relative;
    isolation: isolate;
    display: flex;
    flex: 0 0 clamp(420px, 44vw, 640px);
    flex-direction: column;
    justify-content: space-between;
    margin: var(--space-lg) 0 var(--space-lg) var(--space-lg);
    padding: var(--space-3xl);
    overflow: hidden;
    border-radius: 28px;
    background: var(--color-brand-900);
    color: var(--color-on-primary);
  }

  .auth-layout__photo {
    position: absolute;
    inset: 0;
    z-index: -2;
  }

  .auth-layout__brand::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background:
      linear-gradient(180deg, rgb(28 63 109 / 55%) 0%, transparent 26%, transparent 42%, rgb(28 63 109 / 94%) 100%),
      linear-gradient(90deg, rgb(1 103 238 / 18%), transparent 60%);
  }

  .auth-layout__logo {
    align-self: flex-start;
  }

  .auth-layout__story {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-lg);
  }

  .auth-layout__tagline,
  .auth-layout__lead {
    margin: 0;
    line-height: var(--line-height-base);
  }

  .auth-layout__tagline {
    font: var(--font-weight-medium) var(--font-size-heading-mobile-lg) / 1.1 var(--font-family-heading);
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  .auth-layout__lead {
    max-width: 36ch;
    color: var(--color-brand-100);
    font-size: var(--font-size-body-md);
    text-wrap: pretty;
  }

  .auth-layout__chip {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 236px;
    margin-bottom: var(--space-md);
    padding: 14px 16px;
    border: 1px solid rgb(255 255 255 / 22%);
    border-radius: var(--radius-lg);
    background: rgb(255 255 255 / 14%);
    box-shadow: 0 20px 40px -20px rgb(0 0 0 / 50%);
    backdrop-filter: blur(14px);
    font-size: 12px;
    line-height: var(--line-height-base);
  }

  .auth-layout__chip-head {
    display: flex;
    justify-content: space-between;
    gap: var(--space-md);
    color: var(--color-brand-100);
  }

  .auth-layout__chip-head strong {
    color: var(--color-on-primary);
    font-weight: var(--font-weight-medium);
    font-variant-numeric: tabular-nums;
  }

  .auth-layout__chip-bar {
    height: 6px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: rgb(255 255 255 / 22%);
  }

  .auth-layout__chip-bar span {
    display: block;
    width: 57%;
    height: 100%;
    border-radius: inherit;
    background: var(--color-on-primary);
  }

  .auth-layout__chip-macros {
    display: flex;
    gap: var(--space-lg);
    color: var(--color-on-primary);
    font-variant-numeric: tabular-nums;
  }

  .auth-layout__macro {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .auth-layout__macro::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .auth-layout__macro--protein::before {
    background: var(--color-nutrient-proteins);
  }

  .auth-layout__macro--carbs::before {
    background: var(--color-nutrient-carbs);
  }

  .auth-layout__macro--fats::before {
    background: var(--color-nutrient-fats);
    box-shadow: 0 0 0 1.5px rgb(255 255 255 / 75%);
  }

  .auth-layout__panel,
  .auth-layout--welcome .auth-layout__panel {
    align-items: stretch;
    gap: var(--space-xl);
    min-width: 0;
    max-width: none;
    margin: 0;
    padding: var(--space-3xl) var(--space-2xl);
    overflow-x: clip;
    overflow-y: auto;
  }

  /* One readable column (≈ the reference sign-in forms) instead of stretching across the whole panel. */
  .auth-layout__panel > :slotted(*) {
    width: 100%;
    max-width: 420px;
    margin-inline: auto;
  }

  .auth-layout--welcome .auth-layout__panel {
    justify-content: center;
  }
}

@media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
  .auth-layout-photo-enter-active,
  .auth-layout-photo-leave-active {
    transition: opacity 600ms ease;
  }

  .auth-layout-photo-enter-from,
  .auth-layout-photo-leave-to {
    opacity: 0;
  }
}
</style>
