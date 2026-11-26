<script setup lang="ts">
import { computed, onBeforeUnmount, onErrorCaptured, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type RouteMeta } from 'vue-router'
import BottomNavbar, { bottomNavItems, type BottomNavTab } from '../navigation/BottomNavbar.vue'
import DesktopSidebar, { type DesktopSection } from '../desktop/DesktopSidebar.vue'
import AppButton from './AppButton.vue'
import AppNotifications from './AppNotifications.vue'
import { errorMessage } from '../../lib/errors'
import { provideFriendRequests } from '../../lib/friend-requests'
import { clearNotifications } from '../../lib/notifications'
import { useSession } from '../../lib/session'

const route = useRoute()
const router = useRouter()
const { userId } = useSession()
provideFriendRequests()
watch(userId, clearNotifications)

export type AppSection = NonNullable<RouteMeta['section']>

const SECTION_PATHS: Record<DesktopSection, string> = {
  diary: '/denik',
  workout: '/trenink',
  statistics: '/statistiky',
  community: '/komunita',
  shop: '/obchod',
  settings: '/nastaveni',
}

const section = computed<AppSection>(() => route.meta.section ?? 'diary')

// Logging screens have no navigation item of their own; they open from the diary.
const desktopSection = computed<DesktopSection>(() => (section.value === 'log' ? 'diary' : section.value))

const mobileTab = computed<BottomNavTab>(() => {
  const s = section.value
  return s === 'log' || s === 'settings' ? 'diary' : s
})

// Navigates even when the item is already active, so e.g. the house always leads back to /denik.
function openSection(value: DesktopSection) {
  void router.push(SECTION_PATHS[value])
}

const pageTransition = ref('')
watch(section, (next, previous) => {
  const from = bottomNavItems.findIndex(({ id }) => id === previous)
  const to = bottomNavItems.findIndex(({ id }) => id === next)
  const animate = from >= 0 && to >= 0 && window.matchMedia('(width < 1024px) and (prefers-reduced-motion: no-preference)').matches
  pageTransition.value = animate ? (to > from ? 'app-page-forward' : 'app-page-backward') : ''
})

function pinLeavingPage(element: Element) {
  if (!pageTransition.value || !(element instanceof HTMLElement)) return
  // Keep the outgoing screen at its visible position while the router restores the next scroll position.
  const { top, left, width } = element.getBoundingClientRect()
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
  element.style.setProperty('--leaving-top', `${top}px`)
  element.style.setProperty('--leaving-left', `${left}px`)
  element.style.setProperty('--leaving-width', `${width}px`)
}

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
  clearNotifications()
})
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--statistics': section === 'statistics' }">
    <a href="#main" class="app-shell__skip">Přeskočit na obsah</a>
    <DesktopSidebar :model-value="desktopSection" :home-to="SECTION_PATHS.diary" class="app-shell__sidebar" @select="openSection" />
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
        <RouterView v-else v-slot="{ Component }">
          <Transition :name="pageTransition" :css="Boolean(pageTransition)" @before-leave="pinLeavingPage">
            <div :key="section">
              <component :is="Component" />
            </div>
          </Transition>
        </RouterView>
      </main>
    </div>
    <BottomNavbar :model-value="mobileTab" class="app-shell__bottom" @select="openSection" />
    <AppNotifications />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100dvh;
  background: var(--app-shell-background, var(--color-neutral-100));
}

.app-shell--statistics {
  --app-shell-background: var(--color-neutral-200);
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

@media (width < 1024px) and (prefers-reduced-motion: no-preference) {
  .app-shell {
    overflow-x: clip;
  }

  .app-page-forward-enter-active,
  .app-page-forward-leave-active,
  .app-page-backward-enter-active,
  .app-page-backward-leave-active {
    transition: transform 280ms cubic-bezier(.2, .75, .25, 1);
  }

  .app-page-forward-leave-active,
  .app-page-backward-leave-active {
    position: fixed;
    top: var(--leaving-top);
    left: var(--leaving-left);
    width: var(--leaving-width);
  }

  .app-page-forward-enter-from,
  .app-page-backward-leave-to {
    transform: translateX(100vw);
  }

  .app-page-forward-leave-to,
  .app-page-backward-enter-from {
    transform: translateX(-100vw);
  }
}

@media (min-width: 1024px) {
  /* Sidebar and content form one centered block instead of spanning the whole screen. */
  .app-shell {
    display: grid;
    grid-template-columns: var(--desktop-sidebar-width) minmax(0, var(--desktop-content-width));
    justify-content: center;
    column-gap: var(--desktop-column-gap);
    align-items: start;
    background: var(--color-white);
  }

  .app-shell__sidebar {
    display: flex;
    position: sticky;
    top: var(--space-xl);
    height: calc(100dvh - 2 * var(--space-xl));
    margin-top: var(--space-xl);
    border-radius: var(--desktop-radius);
  }

  .app-shell__bottom {
    display: none;
  }

  .app-shell__main {
    max-width: none;
    padding: var(--space-2xl) 0 var(--space-3xl);
  }
}
</style>
