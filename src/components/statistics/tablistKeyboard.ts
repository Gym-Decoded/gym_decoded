import { nextTick } from 'vue'

/**
 * Arrow/Home/End keyboard handling for a `role="tablist"` with automatic activation.
 * Selects the target tab and moves focus to it (roving tabindex).
 */
export function handleTablistKeydown<T>(event: KeyboardEvent, values: readonly T[], current: T, select: (value: T) => void) {
  const count = values.length
  const index = Math.max(0, values.indexOf(current))
  let target: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      target = (index + 1) % count
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      target = (index - 1 + count) % count
      break
    case 'Home':
      target = 0
      break
    case 'End':
      target = count - 1
      break
    default:
      return
  }
  event.preventDefault()
  const tablist = event.currentTarget as HTMLElement | null
  const value = values[target]
  if (value !== undefined) select(value)
  void nextTick(() => tablist?.querySelectorAll<HTMLElement>('[role="tab"]')[target]?.focus())
}
