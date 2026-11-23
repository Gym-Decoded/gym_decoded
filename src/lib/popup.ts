/** Fixed-position style for a popup anchored at its trigger: right-aligned below it, above it when the viewport runs out. */
export function anchoredPopupStyle(anchor: DOMRect, popup: DOMRect, margin = 16): Record<string, string> {
  const left = Math.max(margin, Math.min(anchor.right - popup.width, window.innerWidth - popup.width - margin))
  const below = anchor.bottom + 8
  const top = below + popup.height > window.innerHeight - margin ? Math.max(margin, anchor.top - 8 - popup.height) : below
  return { left: `${left}px`, top: `${top}px`, margin: '0' }
}
