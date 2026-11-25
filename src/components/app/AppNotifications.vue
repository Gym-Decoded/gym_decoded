<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import UserAvatar from './UserAvatar.vue'
import { errorMessage } from '../../lib/errors'
import { useFriendRequests } from '../../lib/friend-requests'
import { dismissNotification, notifications, showNotification } from '../../lib/notifications'
import { useSession } from '../../lib/session'

const requests = useFriendRequests()
const { userId } = useSession()
const swipe = ref<{
  noticeId: number
  pointerId: number
  element: HTMLElement
  startX: number
  startY: number
  startTime: number
  active: boolean
  distance: number
} | null>(null)
let suppressClickFor: number | null = null

function beforeLeave(element: Element) {
  if (!(element instanceof HTMLElement)) return
  if (swipe.value?.element === element) swipe.value = null
  element.style.top = `${element.offsetTop}px`
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
}

function runAction(id: number, action: () => void) {
  dismissNotification(id)
  action()
}

async function answer(id: number, requestId: number, accept: boolean) {
  const account = userId.value
  try {
    const answered = await requests.respond(requestId, accept)
    if (answered === undefined || userId.value !== account) return
    dismissNotification(id)
    if (answered) {
      showNotification({ tone: 'success', title: accept ? 'Žádost o přátelství přijata' : 'Žádost o přátelství odmítnuta' })
    }
  } catch (error) {
    if (userId.value !== account) return
    showNotification({
      tone: 'danger',
      title: accept ? 'Žádost se nepodařilo přijmout' : 'Žádost se nepodařilo odmítnout',
      detail: errorMessage(error),
    })
  }
}

function onPointerDown(event: PointerEvent, noticeId: number) {
  if (swipe.value || !event.isPrimary || event.button !== 0) return
  suppressClickFor = null
  swipe.value = {
    noticeId,
    pointerId: event.pointerId,
    element: event.currentTarget as HTMLElement,
    startX: event.clientX,
    startY: event.clientY,
    startTime: performance.now(),
    active: false,
    distance: 0,
  }
}

function onPointerMove(event: PointerEvent) {
  const gesture = swipe.value
  if (!gesture || gesture.pointerId !== event.pointerId || gesture.element !== event.currentTarget) return
  const dy = gesture.startY - event.clientY
  if (!gesture.active) {
    const dx = Math.abs(event.clientX - gesture.startX)
    if (Math.max(dx, Math.abs(dy)) < 8) return
    if (dy <= dx) {
      swipe.value = null
      return
    }
    gesture.active = true
    // Once a swipe starts, releasing over either request button must not click it.
    gesture.element.setPointerCapture(event.pointerId)
  }
  gesture.distance = Math.max(0, dy)
}

function onPointerEnd(event: PointerEvent) {
  const gesture = swipe.value
  if (!gesture || gesture.pointerId !== event.pointerId || gesture.element !== event.currentTarget) return
  if (event.type === 'pointerleave' && gesture.active) return
  if (event.type === 'lostpointercapture' && event.target !== gesture.element) return
  const velocity = gesture.distance / Math.max(1, performance.now() - gesture.startTime)
  const dismiss = gesture.distance >= 36 || (gesture.distance >= 14 && velocity > 0.45)
  if (gesture.active && event.type === 'pointerup') suppressClickFor = gesture.noticeId
  swipe.value = null
  if (event.type === 'pointerup' && dismiss) dismissNotification(gesture.noticeId)
}

function onClick(event: MouseEvent, noticeId: number) {
  // Touch browsers can send a trailing click to the original button despite pointer capture.
  if (suppressClickFor !== noticeId || event.detail === 0) return
  suppressClickFor = null
  event.preventDefault()
  event.stopPropagation()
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
          { 'app-notifications__item--request': notice.friendRequest, 'app-notifications__item--swiping': swipe?.noticeId === notice.id && swipe.active },
        ]"
        :style="{ '--notice-swipe-y': swipe?.noticeId === notice.id ? `${-swipe.distance}px` : undefined }"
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
        <template v-if="notice.friendRequest">
          <p class="app-notifications__request-title text-body-xs-semibold">{{ notice.title }}</p>
          <UserAvatar :src="notice.friendRequest.avatar_url" :name="notice.friendRequest.display_name.trim() || notice.friendRequest.username" :size="40" />
          <div :id="`notice-sender-${notice.id}`" class="app-notifications__text app-notifications__identity">
            <p class="text-body-sm-semibold">{{ notice.friendRequest.display_name.trim() || notice.friendRequest.username }}</p>
            <p class="text-body-xs muted">@{{ notice.friendRequest.username }}</p>
          </div>
          <div class="app-notifications__responses" :aria-busy="requests.responding.has(notice.friendRequest.request_id)">
            <button
              type="button"
              class="app-notifications__response app-notifications__response--accept"
              aria-label="Přijmout žádost"
              :aria-describedby="`notice-sender-${notice.id}`"
              :disabled="requests.responding.has(notice.friendRequest.request_id)"
              @click="answer(notice.id, notice.friendRequest.request_id, true)"
            >
              <AppIcon name="check-thin" :width="22" />
            </button>
            <button
              type="button"
              class="app-notifications__response app-notifications__response--decline"
              aria-label="Odmítnout žádost"
              :aria-describedby="`notice-sender-${notice.id}`"
              :disabled="requests.responding.has(notice.friendRequest.request_id)"
              @click="answer(notice.id, notice.friendRequest.request_id, false)"
            >
              <AppIcon name="close-20" :width="22" />
            </button>
          </div>
        </template>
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

.app-notifications__item--request {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  row-gap: var(--space-sm);
  padding: var(--space-md) 12px;
}

.app-notifications__request-title {
  grid-column: 1 / -1;
  color: var(--notice-accent);
}

.app-notifications__identity p {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-notifications__responses {
  display: flex;
  gap: var(--space-sm);
}

.app-notifications__response {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid;
  border-radius: var(--radius-md);
  cursor: pointer;
}

.app-notifications__response--accept {
  border-color: #cbe7d6;
  background: #e2f6eb;
  color: #087348;
}

.app-notifications__response--decline {
  border-color: #f0cbd0;
  background: #fbe8ea;
  color: var(--color-state-danger-strong);
}

.app-notifications__response:disabled {
  opacity: .55;
  cursor: wait;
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
