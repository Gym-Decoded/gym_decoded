<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const open = defineModel<boolean>('open', { default: false })

defineProps<{ label: string }>()

const dialog = ref<HTMLDialogElement | null>(null)
const rendered = ref(false)
const shown = ref(false)

function dismiss() {
  open.value = false
  const el = dialog.value
  if (el?.open) return new Promise<void>((resolve) => el.addEventListener('close', () => resolve(), { once: true }))
}

defineExpose({ dismiss })

function onClick(event: MouseEvent) {
  // Clicks on the backdrop target the <dialog> element itself.
  if (event.target === dialog.value) open.value = false
}

onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})

const DRAG_SLOP = 6
const CLOSE_DISTANCE = 80
const CLOSE_VELOCITY = 0.5
const dragY = ref(0)
let drag: {
  input: 'pointer' | 'touch'
  id: number
  startX: number
  startY: number
  startTime: number
  active: boolean
} | null = null

// The native modal keeps its backdrop and focus trap in place through the exit animation.
watch(
  [open, dialog],
  async ([value, el], _, onCleanup) => {
    if (!el) return
    let superseded = false
    onCleanup(() => { superseded = true })

    if (value) {
      rendered.value = true
      await nextTick()
      if (superseded) return
      if (!el.open) {
        el.showModal()
        // Apply the offscreen starting position before transitioning into view.
        void el.offsetWidth
      }
      shown.value = true
      return
    }

    shown.value = false
    drag = null
    dragY.value = 0
    await nextTick()
    if (superseded) return
    if (el.open) {
      // Flush the closing transform so getAnimations includes the new transition.
      void el.offsetWidth
      await Promise.allSettled(el.getAnimations().map((animation) => animation.finished))
      if (superseded) return
      el.close()
    }
    rendered.value = false
  },
  { immediate: true },
)

function isHandle(event: Event) {
  return event.target instanceof Element && !!event.target.closest('[data-sheet-handle]')
}

function atTop() {
  return (dialog.value?.scrollTop ?? 0) <= 0
}

function startDrag(input: 'pointer' | 'touch', id: number, startX: number, startY: number) {
  drag = { input, id, startX, startY, startTime: performance.now(), active: false }
}

function moveDrag(x: number, y: number) {
  if (!drag) return false
  const dy = y - drag.startY
  if (!drag.active) {
    const dx = Math.abs(x - drag.startX)
    if (Math.max(dx, Math.abs(dy)) < DRAG_SLOP) return false
    if (dy <= dx) {
      drag = null
      return false
    }
    drag.active = true
  }
  dragY.value = Math.max(0, dy)
  return true
}

function endDrag(released: boolean) {
  if (!drag) return
  const velocity = dragY.value / Math.max(1, performance.now() - drag.startTime)
  const shouldClose = dragY.value > CLOSE_DISTANCE || (dragY.value > 10 && velocity > CLOSE_VELOCITY)
  drag = null
  dragY.value = 0
  if (released && shouldClose) open.value = false
}

function onPointerDown(event: PointerEvent) {
  if (!open.value || drag || !event.isPrimary || event.button !== 0) return
  const handle = isHandle(event)
  if (!handle && (event.pointerType === 'touch' || !atTop())) return
  startDrag('pointer', event.pointerId, event.clientX, event.clientY)
  if (handle) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (drag?.input !== 'pointer' || drag.id !== event.pointerId) return
  const wasActive = drag.active
  if (moveDrag(event.clientX, event.clientY) && !wasActive) {
    // Capture on the content so releasing doesn't click a control or the backdrop.
    const content = event.currentTarget as HTMLElement
    content.setPointerCapture(event.pointerId)
  }
}

function onPointerEnd(event: PointerEvent) {
  if (drag?.input !== 'pointer' || drag.id !== event.pointerId) return
  if (event.type === 'pointerleave' && drag.active) return
  endDrag(event.type === 'pointerup')
}

// Content relies on native scrolling. Take over only a downward pull started at the top.
function onTouchStart(event: TouchEvent) {
  if (event.touches.length !== 1) {
    if (drag?.input === 'touch') endDrag(false)
    return
  }
  if (!open.value || drag || !atTop() || isHandle(event)) return
  const touch = event.touches[0]!
  startDrag('touch', touch.identifier, touch.clientX, touch.clientY)
}

function onTouchMove(event: TouchEvent) {
  const touch = event.touches[0]
  if (drag?.input !== 'touch' || drag.id !== touch?.identifier) return
  if (event.touches.length !== 1 || !event.cancelable) {
    endDrag(false)
    return
  }
  if (moveDrag(touch.clientX, touch.clientY)) event.preventDefault()
}

function onTouchEnd(event: TouchEvent) {
  if (drag?.input !== 'touch' || drag.id !== event.changedTouches[0]?.identifier) return
  endDrag(event.type === 'touchend')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="logging-sheet"
    :class="{ 'logging-sheet--shown': shown, 'logging-sheet--dragging': open && dragY > 0 }"
    :style="{ '--sheet-drag-y': `${dragY}px` }"
    :inert="!open"
    :aria-label="label"
    @cancel.prevent="open = false"
    @click="onClick"
  >
    <div
      v-if="rendered"
      class="logging-sheet__content"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @pointerleave="onPointerEnd"
      @lostpointercapture="onPointerEnd"
      @touchstart.passive="onTouchStart"
      @touchmove="onTouchMove"
      @touchend.passive="onTouchEnd"
      @touchcancel.passive="onTouchEnd"
      @dragstart.prevent
    >
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
.logging-sheet {
  --sheet-transition: 280ms cubic-bezier(.2, .75, .25, 1);

  width: 100%;
  max-width: 100%;
  max-height: calc(100dvh - 32px);
  margin: auto 0 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: var(--color-neutral-100);
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scroll-padding-top: calc(var(--space-lg) + 16px);
  transform: translateY(100%);
  transition: transform var(--sheet-transition);
}

.logging-sheet__content {
  user-select: none;
}

.logging-sheet--shown {
  transform: translateY(var(--sheet-drag-y));
}

.logging-sheet--dragging {
  transition: none;
}

.logging-sheet::backdrop {
  background: rgb(10 20 40 / 45%);
  opacity: 0;
  transition: opacity var(--sheet-transition);
}

.logging-sheet--shown::backdrop {
  opacity: 1;
}

@media (min-width: 1024px) {
  /* Slides up over the centered content column instead of spanning the whole screen. */
  .logging-sheet {
    --sheet-width: 560px;

    width: var(--sheet-width);
    max-height: calc(100dvh - 64px);
    margin: auto 0 0 calc(50% + var(--desktop-content-shift) - var(--sheet-width) / 2);
    box-shadow: 0 -8px 40px rgb(0 0 0 / 18%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .logging-sheet,
  .logging-sheet::backdrop {
    transition: none;
  }
}
</style>
