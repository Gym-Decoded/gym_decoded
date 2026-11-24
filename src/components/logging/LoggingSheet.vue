<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const open = defineModel<boolean>('open', { default: false })

defineProps<{ label: string }>()

const dialog = ref<HTMLDialogElement | null>(null)
let opener: HTMLElement | null = null

// Native modal <dialog>: traps focus, closes on Escape, returns focus to the opener.
watch(
  open,
  async (value) => {
    await nextTick()
    const el = dialog.value
    if (!el) return
    if (value && !el.open) {
      opener = document.activeElement as HTMLElement | null
      el.showModal()
    } else if (!value && el.open) {
      el.close()
    }
  },
  { immediate: true },
)

function onClose() {
  if (open.value) open.value = false
  opener?.focus?.()
  opener = null
}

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
let drag: { startY: number; startTime: number } | null = null

function onPointerDown(event: PointerEvent) {
  const handle = (event.target as Element | null)?.closest?.('[data-sheet-handle]')
  if (!handle) return
  drag = { startY: event.clientY, startTime: performance.now() }
  // Capturing on the handle keeps the trailing click off the <dialog>, which would count as a backdrop click.
  ;(handle as HTMLElement).setPointerCapture?.(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (drag) dragY.value = Math.max(0, event.clientY - drag.startY)
}

function onPointerEnd() {
  if (!drag) return
  const velocity = dragY.value / Math.max(1, performance.now() - drag.startTime)
  const dismiss = dragY.value > CLOSE_DISTANCE || (dragY.value > 10 && velocity > CLOSE_VELOCITY)
  drag = null
  dragY.value = 0
  if (dismiss) open.value = false
}
</script>

<template>
  <dialog
    ref="dialog"
    class="logging-sheet"
    :class="{ 'logging-sheet--dragging': dragY > 0 }"
    :style="dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined"
    :aria-label="label"
    @close="onClose"
    @click="onClick"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
  >
    <slot v-if="open" />
  </dialog>
</template>

<style scoped>
.logging-sheet {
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
  transition: transform 0.2s ease;
}

.logging-sheet[open] {
  animation: logging-sheet-in 0.25s ease-out;
}

.logging-sheet[open]::backdrop {
  animation: logging-sheet-fade 0.25s ease-out;
}

@keyframes logging-sheet-in {
  from {
    transform: translateY(100%);
  }
}

@keyframes logging-sheet-fade {
  from {
    opacity: 0;
  }
}

.logging-sheet--dragging {
  transition: none;
}

.logging-sheet::backdrop {
  background: rgb(10 20 40 / 45%);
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
  .logging-sheet[open],
  .logging-sheet[open]::backdrop {
    animation: none;
    transition: none;
  }
}
</style>
