<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import OnboardingPhoto, { type OnboardingPhotoName } from '../onboarding/OnboardingPhoto.vue'
import trendUrl from '../../assets/auth/progress-trend.svg'

interface Slide {
  photo: OnboardingPhotoName
  overlay: 'protein' | 'kcal' | 'trend'
  caption: [string, string]
}

const SLIDES: Slide[] = [
  { photo: 'gym', overlay: 'protein', caption: ['Připravený na svůj první pokrok?', 'Začni ještě dnes.'] },
  { photo: 'food', overlay: 'kcal', caption: ['Objev, co ti dává energii.', 'Jídlo a pohyb pod kontrolou.'] },
  { photo: 'runner', overlay: 'trend', caption: ['Každý krok se počítá.', 'Sleduj, jak se posouváš.'] },
]
const AUTOPLAY_MS = 5000
const GAP = 22
const PROTEIN_BARS = [16, 27, 29, 27, 38, 34, 43]
const WEEK_DAYS = ['P', 'Ú', 'S', 'Č', 'P', 'S', 'N']

const index = ref(0)
const emit = defineEmits<{ slide: [photo: OnboardingPhotoName] }>()
watch(index, (i) => emit('slide', SLIDES[i]!.photo))
const viewport = ref<HTMLElement | null>(null)
// Hover, focus or touch inside the carousel pauses autoplay so the user can read and navigate.
const paused = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let reducedMotion = false
// Slide being scrolled to programmatically; intermediate scroll positions must not flip the caption.
let target: number | null = null
let targetTimeout: ReturnType<typeof setTimeout> | undefined

/** Cards shrink on short screens, so the scroll step is measured instead of fixed. */
function step(): number {
  const card = viewport.value?.firstElementChild as HTMLElement | null
  return card ? card.offsetWidth + GAP : 306 + GAP
}

function onScroll() {
  const el = viewport.value
  if (!el) return
  const current = Math.max(0, Math.min(SLIDES.length - 1, Math.round(el.scrollLeft / step())))
  if (target !== null) {
    if (current === target) target = null
    return
  }
  index.value = current
}

function go(i: number) {
  index.value = i
  const el = viewport.value
  if (!el || el.offsetParent === null) return
  target = i
  clearTimeout(targetTimeout)
  targetTimeout = setTimeout(() => (target = null), 1000)
  el.scrollTo({ left: i * step(), behavior: reducedMotion ? 'auto' : 'smooth' })
}

function schedule() {
  clearTimeout(timer)
  if (reducedMotion || paused.value || document.hidden) return
  timer = setTimeout(() => go((index.value + 1) % SLIDES.length), AUTOPLAY_MS)
}

watch([index, paused], schedule)

onMounted(() => {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.addEventListener('visibilitychange', schedule)
  schedule()
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(targetTimeout)
  document.removeEventListener('visibilitychange', schedule)
})
</script>

<template>
  <div
    class="welcome-carousel"
    @pointerenter="paused = true"
    @pointerleave="paused = false"
    @focusin="paused = true"
    @focusout="paused = false"
  >
    <div ref="viewport" class="welcome-carousel__viewport" aria-hidden="true" @scroll.passive="onScroll">
      <div v-for="(slide, i) in SLIDES" :key="slide.photo" class="welcome-carousel__card" @click="go(i)">
        <OnboardingPhoto :photo="slide.photo" alt="" />
        <div class="welcome-carousel__overlay">
          <div class="welcome-carousel__overlay-heading">
            <span class="welcome-carousel__overlay-title">{{ slide.overlay === 'protein' ? 'Protein' : slide.overlay === 'kcal' ? 'Kalorie' : 'Pokrok' }}</span>
            <span class="welcome-carousel__overlay-period">{{ slide.overlay === 'kcal' ? 'Dnes' : '7 dní' }}</span>
          </div>

          <div v-if="slide.overlay === 'protein'" class="welcome-carousel__bars">
            <span class="welcome-carousel__target" />
            <template v-for="(height, d) in PROTEIN_BARS" :key="d">
              <span class="welcome-carousel__bar" :style="{ left: `${4 + d * 18}px`, top: `${44 - height}px`, height: `${height}px` }" />
              <span class="welcome-carousel__day" :style="{ left: `${6 + d * 18}px` }">{{ WEEK_DAYS[d] }}</span>
            </template>
          </div>

          <template v-else-if="slide.overlay === 'kcal'">
            <span class="welcome-carousel__overlay-title">1 522 / 2 650 kcal</span>
            <span class="welcome-carousel__progress"><span /></span>
            <span class="welcome-carousel__macros">
              <span class="welcome-carousel__macro welcome-carousel__macro--protein">90 g</span>
              <span class="welcome-carousel__macro welcome-carousel__macro--carbs">160 g</span>
              <span class="welcome-carousel__macro welcome-carousel__macro--fats">58 g</span>
            </span>
          </template>

          <div v-else class="welcome-carousel__trend">
            <img :src="trendUrl" width="132" height="48" alt="" />
            <span class="welcome-carousel__trend-text">Každý trénink je krok vpřed.</span>
          </div>
        </div>
      </div>
    </div>

    <p class="welcome-carousel__caption text-body-lg-semibold" :aria-live="paused ? 'polite' : 'off'">
      <Transition name="welcome-caption" mode="out-in">
        <span :key="index">{{ SLIDES[index]!.caption[0] }}<br />{{ SLIDES[index]!.caption[1] }}</span>
      </Transition>
    </p>

    <div class="welcome-carousel__dots">
      <button
        v-for="(slide, i) in SLIDES"
        :key="slide.photo"
        type="button"
        class="welcome-carousel__dot"
        :aria-label="`Snímek ${i + 1} ze ${SLIDES.length}`"
        :aria-current="i === index ? 'true' : undefined"
        @click="go(i)"
      >
        <span class="welcome-carousel__pip" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.welcome-carousel {
  --card-h: 374px;
  --card-w: calc(var(--card-h) * 306 / 374);

  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.welcome-carousel__viewport {
  display: flex;
  gap: 22px;
  width: 100%;
  height: var(--card-h);
  padding-inline: calc(50% - var(--card-w) / 2);
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.welcome-carousel__viewport::-webkit-scrollbar {
  display: none;
}

.welcome-carousel__card {
  position: relative;
  flex: 0 0 var(--card-w);
  height: var(--card-h);
  overflow: hidden;
  border-radius: 24px;
  scroll-snap-align: center;
  cursor: pointer;
}

.welcome-carousel__overlay {
  position: absolute;
  bottom: 24px;
  left: 24px;
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 156px;
  height: 117px;
  padding: 12px;
  overflow: hidden;
  border-radius: 12px;
  background: rgb(28 63 109 / 62%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 18%);
  backdrop-filter: blur(12px);
  color: var(--color-on-primary);
  font-family: var(--font-family-base);
  line-height: var(--line-height-base);
}

.welcome-carousel__overlay-heading {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 17px;
}

.welcome-carousel__overlay-title {
  flex: 1;
  font-size: 13px;
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
}

.welcome-carousel__overlay-period {
  font-size: 9px;
  white-space: nowrap;
}

.welcome-carousel__bars,
.welcome-carousel__trend {
  position: relative;
  flex-shrink: 0;
  width: 132px;
  height: 66px;
}

.welcome-carousel__target {
  position: absolute;
  top: 13.4px;
  left: 0;
  width: 132px;
  height: 1px;
  background: var(--color-on-primary);
}

.welcome-carousel__bar {
  position: absolute;
  width: 12px;
  border-radius: 2px;
  background: var(--color-nutrient-proteins);
}

.welcome-carousel__day {
  position: absolute;
  top: 51px;
  font-size: 8px;
}

.welcome-carousel__progress {
  position: relative;
  flex-shrink: 0;
  width: 132px;
  height: 5px;
  overflow: hidden;
  border-radius: 2.5px;
  background: rgb(255 255 255 / 24%);
}

.welcome-carousel__progress span {
  position: absolute;
  inset: 0 auto 0 0;
  width: 76px;
  border-radius: 2.5px;
  background: var(--color-nutrient-kcal);
}

.welcome-carousel__macros {
  display: flex;
  gap: var(--space-md);
  width: 132px;
  height: 19px;
}

.welcome-carousel__macro {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 8px;
  white-space: nowrap;
}

.welcome-carousel__macro::before {
  content: '';
  width: 34px;
  height: 2px;
}

.welcome-carousel__macro--protein::before {
  background: var(--color-nutrient-proteins);
}

.welcome-carousel__macro--carbs::before {
  background: var(--color-nutrient-carbs);
}

.welcome-carousel__macro--fats::before {
  background: var(--color-nutrient-fats);
}

.welcome-carousel__trend img {
  position: absolute;
  top: 0;
  left: 0;
}

.welcome-carousel__trend-text {
  position: absolute;
  top: 53px;
  left: 0;
  font-size: 8px;
  white-space: nowrap;
}

.welcome-carousel__caption {
  width: min(329px, 100% - 64px);
  min-height: 64px;
  margin: 0;
  padding-top: 20px;
  color: var(--color-black-800);
  text-align: center;
}

.welcome-carousel__dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 40px;
}

.welcome-carousel__dot {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 32px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.welcome-carousel__pip {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background: var(--color-neutral-main);
}

.welcome-carousel__dot[aria-current='true'] .welcome-carousel__pip {
  width: 24px;
  background: var(--color-primary-main);
}

.welcome-carousel__dot:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

/*
 * Short phones (e.g. iPhone SE, 375 × 667 minus browser bars): the photo gives up height first so the
 * sign-up buttons stay on screen. Fixed parts of the welcome screen: 390 px, or 296 px in the compact tier.
 */
@media (max-width: 1023px) and (max-height: 851px) {
  .welcome-carousel {
    --card-h: clamp(240px, 100dvh - 390px, 374px);
  }
}

@media (max-width: 1023px) and (max-height: 699px) {
  .welcome-carousel {
    --card-h: clamp(240px, 100dvh - 296px, 374px);
  }

  .welcome-carousel__caption {
    min-height: 56px;
    padding-top: 12px;
  }

  .welcome-carousel__dots {
    height: 28px;
  }
}

@media (min-width: 1024px) {
  .welcome-carousel {
    gap: var(--space-xl);
  }

  .welcome-carousel__viewport {
    display: none;
  }

  .welcome-carousel__caption {
    width: 100%;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .welcome-carousel__pip {
    transition: width 300ms cubic-bezier(0.2, 0.7, 0.2, 1), background-color 300ms ease;
  }

  .welcome-caption-enter-active,
  .welcome-caption-leave-active {
    transition: opacity 200ms ease;
  }

  .welcome-caption-enter-from,
  .welcome-caption-leave-to {
    opacity: 0;
  }
}
</style>
