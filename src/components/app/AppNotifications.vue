<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import { useSwipeToDismiss } from './swipe-dismiss'
import { dismissNotification, notifications } from '../../lib/notifications'

const { swipe, onPointerDown, onPointerMove, onPointerEnd, onClick, release } = useSwipeToDismiss(dismissNotification)

function beforeLeave(element: Element) {
  if (!(element instanceof HTMLElement)) return
  release(element)
  element.style.top = `${element.offsetTop}px`
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
}

function runAction(id: number, action: () => void) {
  dismissNotification(id)
  action()
}
</script>

<template>
  <div class="app-notifications" role="status" aria-atomic="false">
    <TransitionGroup tag="ul" name="notice" class="app-notifications__list list-reset stack-sm" @before-leave="beforeLeave">
      <li
        v-for="notice in notifications"
        :key="notice.id"
        class="app-notifications__item"
        :class="[
          `app-notifications__item--${notice.tone}`,
          { 'app-notifications__item--custom': 'component' in notice, 'app-notifications__item--swiping': swipe?.key === notice.id && swipe.active },
        ]"
        :style="{ '--notice-swipe-y': swipe?.key === notice.id ? `${-swipe.distance}px` : undefined }"
        @pointerdown="onPointerDown($event, notice.id)"
        @pointermove="onPointerMove"
        @pointerup="onPointerEnd"
        @pointercancel="onPointerEnd"
        @pointerleave="onPointerEnd"
        @lostpointercapture="onPointerEnd"
        @click.capture="onClick($event, notice.id)"
        @keydown.esc.stop="dismissNotification(notice.id)"
        @dragstart.prevent
      >
        <component :is="notice.component" v-if="'component' in notice" v-bind="notice.props" :notice-id="notice.id" />
        <template v-else>
          <span class="app-notifications__icon" aria-hidden="true">
            <AppIcon v-if="notice.tone === 'success'" name="check-thin" :width="20" />
            <span v-else class="text-body-md-semibold">!</span>
          </span>
          <div class="app-notifications__text">
            <p class="text-body-sm-semibold">{{ notice.title }}</p>
            <p v-if="notice.detail" class="text-body-sm muted">{{ notice.detail }}</p>
            <button v-if="notice.action" type="button" class="app-notifications__action text-body-xs-semibold" @click="runAction(notice.id, notice.action.run)">
              {{ notice.action.label }}
            </button>
          </div>
          <button type="button" class="app-notifications__close" aria-label="Zavřít oznámení" @click="dismissNotification(notice.id)">
            <AppIcon name="close-20" :width="18" />
          </button>
        </template>
      </li>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.app-notifications {
  position: fixed;
  z-index: 80;
  top: max(var(--space-md), env(safe-area-inset-top));
  left: 50%;
  width: min(420px, calc(100% - 2 * var(--space-lg)));
  transform: translateX(-50%);
  pointer-events: none;
}

.app-notifications__list {
  position: relative;
  isolation: isolate;
}

.app-notifications__item {
  --notice-accent: var(--color-primary-700);
  --notice-icon: #e8f0ff;
  --notice-surface: #f5f8ff;
  --notice-border: #d6e3f7;

  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: 12px var(--space-md) 12px var(--space-lg);
  border: 1px solid var(--notice-border);
  border-radius: var(--radius-lg);
  background: var(--notice-surface);
  pointer-events: auto;
  touch-action: pan-x pinch-zoom;
  user-select: none;
  translate: 0 var(--notice-swipe-y, 0px);
  transition: translate 160ms ease-out;
}

.app-notifications__item--swiping {
  transition: none;
}

.app-notifications__item--custom {
  display: block;
  padding: var(--space-md) 12px;
}

.app-notifications__item--success {
  --notice-accent: #087348;
  --notice-icon: #e2f6eb;
  --notice-surface: #f4fbf7;
  --notice-border: #d5eadd;
}

.app-notifications__item--danger {
  --notice-accent: var(--color-state-danger-strong);
  --notice-icon: #fbe8ea;
  --notice-surface: #fff6f7;
  --notice-border: #f4d9dd;
}

:root[data-theme='dark'] .app-notifications__item {
  --notice-icon: #1d3a63;
  --notice-surface: #172235;
  --notice-border: #26385a;
}

:root[data-theme='dark'] .app-notifications__item--success {
  --notice-accent: #4ad98f;
  --notice-icon: #163a29;
  --notice-surface: #13251d;
  --notice-border: #1f4031;
}

:root[data-theme='dark'] .app-notifications__item--danger {
  --notice-icon: #4a1d22;
  --notice-surface: #2a171a;
  --notice-border: #4a2529;
}

.app-notifications__icon {
  display: grid;
  flex: 0 0 32px;
  place-items: center;
  height: 32px;
  border-radius: 50%;
  background: var(--notice-icon);
  color: var(--notice-accent);
}

.app-notifications__text {
  display: grid;
  flex: 1;
  gap: var(--space-xs);
  min-width: 0;
  overflow-wrap: anywhere;
}

.app-notifications__action {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  min-height: 24px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--notice-accent);
  text-align: start;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.app-notifications__close {
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-neutral-strong);
  cursor: pointer;
}

.notice-enter-active {
  transition: transform 220ms cubic-bezier(.2, .75, .25, 1), opacity 180ms ease-out;
}

.notice-leave-active {
  position: absolute;
  z-index: -1;
  inset-inline: 0;
  pointer-events: none;
  transition: transform 180ms ease-in, opacity 180ms ease-in;
}

.notice-move:not(.app-notifications__item--swiping) {
  transition: transform 220ms cubic-bezier(.2, .75, .25, 1);
}

.notice-enter-from,
.notice-leave-to {
  transform: translateY(-16px);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .app-notifications__item,
  .notice-enter-active,
  .notice-leave-active,
  .notice-move:not(.app-notifications__item--swiping) {
    transition: none;
  }
}

@media (min-width: 1024px) {
  .app-notifications {
    left: calc(50% + var(--desktop-content-shift));
  }
}
</style>
