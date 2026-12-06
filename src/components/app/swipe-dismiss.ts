import { ref } from 'vue'

interface Gesture {
  key: number
  pointerId: number
  element: HTMLElement
  startX: number
  startY: number
  startTime: number
  active: boolean
  distance: number
}

/**
 * Upward swipe that dismisses an element: it follows the finger once the movement is mostly vertical and dismisses
 * past 36 px or after a quick 14 px flick. Releasing a swipe over a button never clicks that button.
 */
export function useSwipeToDismiss(dismiss: (key: number) => void) {
  const swipe = ref<Gesture | null>(null)
  let suppressClickFor: number | null = null

  function onPointerDown(event: PointerEvent, key: number) {
    if (swipe.value || !event.isPrimary || event.button !== 0) return
    suppressClickFor = null
    swipe.value = {
      key,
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
    const dismissed = gesture.distance >= 36 || (gesture.distance >= 14 && velocity > 0.45)
    if (gesture.active && event.type === 'pointerup') suppressClickFor = gesture.key
    swipe.value = null
    if (event.type === 'pointerup' && dismissed) dismiss(gesture.key)
  }

  function onClick(event: MouseEvent, key: number) {
    // Touch browsers can send a trailing click to the original button despite pointer capture.
    if (suppressClickFor !== key || event.detail === 0) return
    suppressClickFor = null
    event.preventDefault()
    event.stopPropagation()
  }

  /** Drops the gesture of an element that is leaving the DOM. */
  function release(element: HTMLElement) {
    if (swipe.value?.element === element) swipe.value = null
  }

  return { swipe, onPointerDown, onPointerMove, onPointerEnd, onClick, release }
}
