<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { useRouter } from 'vue-router'
import AppIcon from '../base/AppIcon.vue'
import chevronUrl from '../../assets/auth/chevron-auth.svg'

const props = withDefaults(
  defineProps<{
    title: string
    /** `chevron` is the auth-form header, `angle` the system-screen header in Figma. */
    icon?: 'chevron' | 'angle'
    /** Where „Zpět“ leads when the page was opened directly. */
    fallback?: RouteLocationRaw
  }>(),
  { icon: 'chevron', fallback: '/vitej' },
)

const router = useRouter()

function back() {
  if (window.history.state?.back) router.back()
  else void router.replace(props.fallback)
}
</script>

<template>
  <header class="auth-header">
    <button type="button" class="auth-header__back" aria-label="Zpět" @click="back">
      <img v-if="icon === 'chevron'" class="theme-icon" :src="chevronUrl" width="20" height="20" alt="" />
      <AppIcon v-else name="angle-left" />
    </button>
    <h1 class="auth-header__title">{{ title }}</h1>
  </header>
</template>

<style scoped>
.auth-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  min-height: 44px;
}

.auth-header__back {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 22px;
  background: var(--color-neutral-100);
  color: var(--color-primary-900);
  cursor: pointer;
}

@media (hover: hover) {
  .auth-header__back:hover {
    background: var(--color-white);
    box-shadow: 0 6px 16px -8px rgb(28 63 109 / 35%);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .auth-header__back {
    transition: background-color 160ms ease, box-shadow 200ms ease, scale 120ms ease;
  }

  .auth-header__back:active {
    scale: 0.94;
  }
}

.auth-header__title {
  flex: 1;
  min-width: 0;
  margin: 0;
  color: var(--color-black-800);
  font: var(--font-weight-medium) var(--font-size-body-lg) / var(--line-height-base) var(--font-family-base);
}

@media (min-width: 1024px) {
  .auth-header__title {
    font: var(--font-weight-medium) var(--font-size-heading-desktop-md) / var(--line-height-base) var(--font-family-heading);
  }
}
</style>
