<script setup lang="ts">
import OnboardingPhoto from '../onboarding/OnboardingPhoto.vue'

withDefaults(
  defineProps<{
    /** `welcome` lets the mobile photo carousel run edge to edge (Účet / Vítej). */
    variant?: 'form' | 'welcome'
  }>(),
  { variant: 'form' },
)
</script>

<template>
  <div class="auth-layout" :class="`auth-layout--${variant}`">
    <aside class="auth-layout__brand" aria-label="Gym Decoded">
      <p class="auth-layout__wordmark">GYM<br />DECODED</p>
      <p class="auth-layout__tagline">Tvůj pokrok.<br />Každý den.</p>
      <div class="auth-layout__photo">
        <OnboardingPhoto photo="gym" alt="" />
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
  background: var(--color-neutral-200);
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
    display: flex;
    flex: 0 0 clamp(400px, 36.1vw, 520px);
    flex-direction: column;
    gap: var(--space-xl);
    padding: 72px var(--space-4xl) var(--space-4xl);
    overflow: hidden;
    background: var(--color-primary-main);
    color: var(--color-neutral-100);
  }

  .auth-layout__wordmark,
  .auth-layout__tagline {
    margin: 0;
    font-family: var(--font-family-heading);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-base);
  }

  .auth-layout__wordmark {
    font-size: 48px;
  }

  .auth-layout__tagline {
    font-size: var(--font-size-heading-desktop-md);
  }

  .auth-layout__photo {
    flex: 1 0 0;
    min-height: 0;
    width: min(100%, 392px);
    overflow: hidden;
    border-radius: 24px;
  }

  .auth-layout__panel,
  .auth-layout--welcome .auth-layout__panel {
    align-items: stretch;
    gap: var(--space-xl);
    min-width: 0;
    max-width: none;
    margin: 0;
    padding: var(--space-3xl) clamp(var(--space-2xl), 8.33vw, 120px);
    overflow-x: clip;
    overflow-y: auto;
  }

  .auth-layout--welcome .auth-layout__panel {
    justify-content: center;
  }
}
</style>
