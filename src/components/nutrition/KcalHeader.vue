<script setup lang="ts">
import { computed } from 'vue'
import KcalStat from './KcalStat.vue'
import { progressPercent } from './types'

const props = withDefaults(
  defineProps<{
    consumed: number
    goal: number
    remainingLabel?: string
    consumedLabel?: string
    goalLabel?: string
  }>(),
  {
    remainingLabel: 'Zbývá',
    consumedLabel: 'Zkonzumováno',
    goalLabel: 'Cíl',
  },
)

const remaining = computed(() => Math.max(0, props.goal - props.consumed))
const percent = computed(() => progressPercent(props.consumed, props.goal))
const overGoal = computed(() => props.goal > 0 && props.consumed > props.goal)

// Full ring that fills clockwise from the top, like the MyFitnessPal "Remaining" dashboard.
const SIZE = 136
const STROKE = 11
const CENTER = SIZE / 2
const RADIUS = CENTER - STROKE / 2
const RING_PATH = `M ${CENTER} ${CENTER - RADIUS} A ${RADIUS} ${RADIUS} 0 1 1 ${CENTER} ${CENTER + RADIUS} A ${RADIUS} ${RADIUS} 0 1 1 ${CENTER} ${CENTER - RADIUS}`
</script>

<template>
  <div class="kcal-header" :class="{ 'kcal-header--over-goal': overGoal }">
    <KcalStat class="kcal-header__side" :value="remaining" :label="remainingLabel" />
    <div class="kcal-header__ring">
      <svg
        class="kcal-header__gauge"
        :width="SIZE"
        :height="SIZE"
        :viewBox="`0 0 ${SIZE} ${SIZE}`"
        fill="none"
        aria-hidden="true"
      >
        <path class="kcal-header__track" :d="RING_PATH" :stroke-width="STROKE" />
        <Transition name="kcal-header-progress" appear>
          <path
            v-if="percent > 0"
            class="kcal-header__progress"
            :d="RING_PATH"
            :stroke-width="STROKE"
            stroke-linecap="round"
            pathLength="100"
            :stroke-dasharray="`${percent} 100`"
          />
        </Transition>
      </svg>
      <KcalStat class="kcal-header__remaining" size="md" :value="consumed" :label="consumedLabel" />
    </div>
    <KcalStat class="kcal-header__side" :value="goal" :label="goalLabel" />
  </div>
</template>

<style scoped>
.kcal-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 136px minmax(0, 1fr);
  align-items: center;
  column-gap: var(--space-md);
  width: 100%;
}

.kcal-header__ring {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 136px;
  height: 136px;
}

.kcal-header__gauge {
  position: absolute;
  inset: 0;
}

.kcal-header__track {
  stroke: var(--color-ring-track);
}

.kcal-header__progress {
  stroke: var(--color-nutrient-kcal);
}

.kcal-header--over-goal .kcal-header__progress {
  stroke: var(--color-state-danger);
}

@media (prefers-reduced-motion: no-preference) {
  .kcal-header__progress {
    transition: stroke-dasharray 320ms cubic-bezier(.2, .75, .25, 1), opacity 150ms ease-out, stroke 160ms ease-out;
  }

  .kcal-header-progress-enter-from,
  .kcal-header-progress-leave-to {
    stroke-dasharray: 0 100;
    opacity: 0;
  }
}

.kcal-header__remaining {
  position: relative;
}
</style>
