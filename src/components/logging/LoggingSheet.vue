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

// Swiping the handle (`[data-sheet-handle]` inside the content) down dismisses the sheet.
const CLOSE_DISTANCE = 80
const CLOSE_VELOCITY = 0.5
const dragY = ref(0)
let drag: { pointerId: number; startY: number; startTime: number } | null = null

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

function onPointerDown(event: PointerEvent) {
  if (!open.value || drag || !event.isPrimary || event.button !== 0) return
  const handle = (event.target as Element | null)?.closest?.('[data-sheet-handle]')
  if (!handle) return
  drag = { pointerId: event.pointerId, startY: event.clientY, startTime: performance.now() }
  // Capturing on the handle keeps the trailing click off the <dialog>, which would count as a backdrop click.
  ;(handle as HTMLElement).setPointerCapture?.(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) dragY.value = Math.max(0, event.clientY - drag.startY)
}

function onPointerEnd(event: PointerEvent) {
  if (drag?.pointerId !== event.pointerId) return
  const velocity = dragY.value / Math.max(1, performance.now() - drag.startTime)
  const dismiss = dragY.value > CLOSE_DISTANCE || (dragY.value > 10 && velocity > CLOSE_VELOCITY)
  drag = null
  dragY.value = 0
  if (event.type === 'pointerup' && dismiss) open.value = false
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
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
    @lostpointercapture="onPointerEnd"
  >
    <slot v-if="rendered" />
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
  scroll-padding-top: calc(var(--space-lg) + 16px);
  transform: translateY(100%);
  transition: transform var(--sheet-transition);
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
