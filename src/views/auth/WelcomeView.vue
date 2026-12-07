<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import WelcomeCarousel from '../../components/auth/WelcomeCarousel.vue'
import type { OnboardingPhotoName } from '../../components/onboarding/OnboardingPhoto.vue'

const route = useRoute()
// The desktop brand panel shows the photo of the current carousel slide.
const photo = ref<OnboardingPhotoName>('gym')
</script>

<template>
  <AuthLayout variant="welcome" :photo="photo">
    <h1 class="welcome__wordmark">
      <span class="welcome__greeting text-body-sm-semibold">Vítej v</span>
      <span class="welcome__brand text-heading-sm-m">GYM DECODED</span>
    </h1>
    <WelcomeCarousel class="welcome__carousel" @slide="photo = $event" />
    <div class="welcome__actions">
      <AuthButton label="Vytvořit účet zdarma" :to="{ path: '/registrace', query: route.query }" />
      <AuthButton label="Přihlásit se" variant="text" :to="{ path: '/prihlaseni', query: route.query }" />
    </div>
    <a class="welcome__footer text-body-xs" href="/">O aplikaci Gym Decoded</a>
  </AuthLayout>
</template>

<style scoped>
.welcome__wordmark {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  margin-block: 0 44px;
}

.welcome__greeting {
  color: var(--color-neutral-muted);
}

.welcome__brand {
  color: var(--color-primary-main);
}

.welcome__actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: min(329px, 100% - 64px);
  margin-top: 44px;
}

.welcome__footer {
  width: min(329px, 100% - 64px);
  margin-block: 0;
  padding-top: var(--space-md);
  color: var(--color-neutral-muted);
  text-align: center;
}

/* Keeps the actions on short phones; the photo card shrinks in WelcomeCarousel with the same tiers. */
@media (max-width: 1023px) and (max-height: 851px) {
  .welcome__wordmark {
    margin-bottom: var(--space-xl);
  }

  .welcome__actions {
    margin-top: var(--space-xl);
  }
}

@media (max-width: 1023px) and (max-height: 699px) {
  .welcome__wordmark {
    margin-bottom: 12px;
  }

  .welcome__actions {
    margin-top: 12px;
  }

  .welcome__footer {
    display: none;
  }
}

@media (min-width: 1024px) {
  .welcome__wordmark {
    margin-bottom: var(--space-lg);
  }

  .welcome__brand {
    font-size: var(--font-size-heading-desktop-md);
    letter-spacing: -0.01em;
  }

  .welcome__actions,
  .welcome__footer {
    width: 100%;
  }

  .welcome__actions {
    margin-top: 0;
  }
}
</style>
