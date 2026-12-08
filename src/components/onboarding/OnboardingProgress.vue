<script setup lang="ts">
import { onMounted, ref } from 'vue'

const props = defineProps<{
  title: string
  /** 1-based position in the progress bar; null hides the progress. */
  position: number | null
  total: number
  /** Light text and track on the primary colour. */
  blue?: boolean
}>()

/** Starts one segment short so the current one fills in on the first render too. */
const mounted = ref(false)
onMounted(() => requestAnimationFrame(() => requestAnimationFrame(() => (mounted.value = true))))

function filled(part: number) {
  if (!props.position) return false
  return part < props.position || (part === props.position && mounted.value)
}
</script>

<template>
  <header class="onboarding-progress" :class="{ 'onboarding-progress--blue': blue }">
    <div class="onboarding-progress__header">
      <p class="text-body-sm-semibold">{{ title }}</p>
      <p v-if="position" class="onboarding-progress__count text-body-xs" aria-hidden="true">{{ position }} / {{ total }}</p>
    </div>
    <div
      v-if="position"
      class="onboarding-progress__bar"
      role="progressbar"
      aria-label="Průběh úvodního nastavení"
      aria-valuemin="0"
      :aria-valuemax="total"
      :aria-valuenow="position"
    >
      <span v-for="part in total" :key="part" class="onboarding-progress__segment" :class="{ 'is-filled': filled(part) }" />
    </div>
  </header>
</template>

<style scoped>
.onboarding-progress {
  --progress-ink: var(--color-primary-900);
  --progress-muted: var(--color-neutral-muted);
  --progress-track: var(--color-neutral-main);
  --progress-fill: linear-gradient(90deg, var(--color-primary-400), var(--color-primary-main));
  display: flex;
  flex-direction: column;
  gap: 20px;
  color: var(--progress-ink);
}

.onboarding-progress--blue {
  --progress-ink: var(--color-on-primary);
  --progress-muted: var(--color-on-primary);
  --progress-track: var(--color-primary-400);
  --progress-fill: var(--color-on-primary);
}

.onboarding-progress__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 24px;
}

.onboarding-progress__count {
  color: var(--progress-muted);
  font-variant-numeric: tabular-nums;
}

.onboarding-progress__bar {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3px;
  height: 4px;
}

.onboarding-progress__segment {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--progress-track);
}

.onboarding-progress__segment::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--progress-fill);
  transform: scaleX(0);
  transform-origin: left;
}

.onboarding-progress__segment.is-filled::after {
  transform: scaleX(1);
}

@media (prefers-reduced-motion: no-preference) {
  .onboarding-progress,
  .onboarding-progress__count {
    transition: color 280ms ease;
  }

  .onboarding-progress__segment {
    transition: background-color 280ms ease;
  }

  .onboarding-progress__segment::after {
    transition: transform 900ms 150ms cubic-bezier(.22, .61, .36, 1);
  }
}
</style>
