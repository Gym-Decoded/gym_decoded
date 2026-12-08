/**
 * Hero photo switcher on the static home page. Without JavaScript only the first slide is shown; this script
 * reveals the other slides and the controls. Autoplay advances when the active tab's CSS progress animation ends,
 * so pausing it (the pause button, keyboard focus inside) also freezes the progress bar, and reduced motion
 * disables it. Mouse clicks leave focus on the tab, so only keyboard focus (:focus-visible) counts as a pause.
 */
function initSlides(root: HTMLElement) {
  const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')]
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-slide-tab]')]
  const controls = root.querySelector<HTMLElement>('[data-slide-controls]')
  const toggle = root.querySelector<HTMLButtonElement>('[data-slide-toggle]')
  if (slides.length < 2 || tabs.length !== slides.length || !controls || !toggle) return

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let index = 0
  let stopped = reducedMotion
  let focused = false

  function show(next: number) {
    index = (next + slides.length) % slides.length
    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === index)
      slide.inert = i !== index
    })
    tabs.forEach((tab, i) => {
      tab.classList.toggle('is-active', i === index)
      tab.setAttribute('aria-current', String(i === index))
    })
  }

  function sync() {
    root.classList.toggle('is-paused', stopped || focused)
    toggle!.classList.toggle('is-stopped', stopped)
    toggle!.setAttribute('aria-label', stopped ? 'Spustit prezentaci' : 'Pozastavit prezentaci')
  }

  slides.forEach((slide) => (slide.hidden = false))
  controls.hidden = false
  toggle.hidden = reducedMotion
  root.dataset.ready = ''
  show(0)
  sync()

  tabs.forEach((tab, i) => tab.addEventListener('click', () => show(i)))
  toggle.addEventListener('click', () => {
    stopped = !stopped
    sync()
  })
  root.addEventListener('animationend', (event) => {
    if (event.animationName === 'site-progress') show(index + 1)
  })
  root.addEventListener('focusin', (event) => {
    focused = (event.target as Element).matches(':focus-visible')
    sync()
  })
  root.addEventListener('focusout', (event) => {
    focused = focused && root.contains(event.relatedTarget as Node | null)
    sync()
  })

  // Swipe on touch screens; the tabs are the click and keyboard alternative.
  const stage = root.querySelector<HTMLElement>('[data-slide-stage]')
  let startX: number | null = null
  stage?.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse') startX = event.clientX
  })
  stage?.addEventListener('pointerup', (event) => {
    if (startX === null) return
    const distance = event.clientX - startX
    startX = null
    if (Math.abs(distance) > 40) show(index + (distance < 0 ? 1 : -1))
  })
  stage?.addEventListener('pointercancel', () => (startX = null))
}

document.querySelectorAll<HTMLElement>('[data-slides]').forEach(initSlides)
