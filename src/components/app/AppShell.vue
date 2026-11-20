<script setup lang="ts">
import { computed, onBeforeUnmount, onErrorCaptured, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BottomNavbar, { type BottomNavTab } from '../navigation/BottomNavbar.vue'
import DesktopSidebar, { type DesktopSection } from '../desktop/DesktopSidebar.vue'
import AppButton from './AppButton.vue'
import { errorMessage } from '../../lib/errors'

const route = useRoute()
const router = useRouter()

export type AppSection = DesktopSection

const SECTION_PATHS: Record<AppSection, string> = {
  diary: '/denik',
  workout: '/trenink',
  log: '/zapis',
  statistics: '/statistiky',
  community: '/komunita',
  shop: '/obchod',
  settings: '/nastaveni',
}

const section = computed<AppSection>(() => (route.meta.section as AppSection | undefined) ?? 'diary')

const desktopSection = computed<DesktopSection>({
  get: () => section.value,
  set: (value) => void router.push(SECTION_PATHS[value]),
})

const mobileTab = computed<BottomNavTab>({
  get: () => {
    const s = section.value
    return s === 'log' || s === 'settings' ? 'diary' : s
  },
  set: (value) => void router.push(SECTION_PATHS[value]),
})

// Application error boundary: a failing screen shows a recoverable error instead of a blank app.
const crash = ref<string | null>(null)
onErrorCaptured((error) => {
  console.error(error)
  crash.value = errorMessage(error, 'Obrazovku se nepodařilo zobrazit.')
  return false
})
watch(
  () => route.fullPath,
  () => (crash.value = null),
)

const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const updateOnline = () => (online.value = navigator.onLine)
onMounted(() => {
  window.addEventListener('online', updateOnline)
  window.addEventListener('offline', updateOnline)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', updateOnline)
  window.removeEventListener('offline', updateOnline)
})
</script>

<template>
  <div class="app-shell">
    <a href="#main" class="app-shell__skip">Přeskočit na obsah</a>
    <DesktopSidebar v-model="desktopSection" class="app-shell__sidebar" />
    <div class="app-shell__content">
      <p v-if="!online" class="app-shell__offline text-body-sm" role="status">
        Jsi offline. Rozepsané údaje zůstanou zachované, uložit je půjde po obnovení připojení.
      </p>
      <main id="main" class="app-shell__main" tabindex="-1">
        <div v-if="crash" class="app-shell__crash" role="alert">
          <p class="text-body-lg-semibold">Tuto obrazovku se nepodařilo zobrazit</p>
          <p class="text-body-sm">{{ crash }}</p>
          <AppButton @click="router.go(0)">Načíst znovu</AppButton>
        </div>
        <RouterView v-else />
      </main>
    </div>
    <BottomNavbar v-model="mobileTab" class="app-shell__bottom" />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100dvh;
  background: var(--color-neutral-100);
}

.app-shell__skip {
  position: absolute;
  left: -9999px;
  top: 8px;
  z-index: 100;
  padding: 8px 12px;
  border-radius: var(--radius-md);
  background: var(--color-white);
  color: var(--color-primary-main);
}

.app-shell__skip:focus {
  left: 8px;
}

.app-shell__sidebar {
  display: none;
}

.app-shell__content {
  min-width: 0;
}

.app-shell__main {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: var(--space-lg) var(--space-lg) calc(96px + env(safe-area-inset-bottom));
  outline: none;
}

.app-shell__offline {
  padding: var(--space-md) var(--space-lg);
  background: #fff4d6;
  color: #5c4300;
  text-align: center;
}

.app-shell__crash {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-md);
  padding: var(--space-xl);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.app-shell__bottom {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
}

@media (min-width: 1024px) {
  .app-shell {
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
    background: var(--color-white);
  }

  .app-shell__sidebar {
    display: flex;
    position: sticky;
    top: 0;
    height: 100dvh;
  }

  .app-shell__bottom {
    display: none;
  }

  .app-shell__main {
    max-width: 1040px;
    padding: var(--space-2xl) var(--space-2xl) var(--space-3xl);
  }
}
</style>
