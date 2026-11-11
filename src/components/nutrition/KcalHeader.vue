<script setup lang="ts">
import { computed } from 'vue'
import KcalStat from './KcalStat.vue'
import { progressPercent } from './types'

const props = withDefaults(
  defineProps<{
    consumed?: number
    goal?: number
    remainingLabel?: string
    consumedLabel?: string
    goalLabel?: string
  }>(),
  {
    consumed: 1522,
    goal: 2650,
    remainingLabel: 'Zbývá',
    consumedLabel: 'Zkonzumováno',
    goalLabel: 'Cíl',
  },
)

const remaining = computed(() => Math.max(0, props.goal - props.consumed))
const percent = computed(() => progressPercent(props.consumed, props.goal))

// 270° gauge (open at the bottom) on a 146 px ring with a 5.84 px stroke, as in Figma.
const STROKE = 5.84
const RADIUS = 73 - STROKE / 2
const OFFSET = RADIUS * Math.SQRT1_2
const ARC_PATH = `M ${73 - OFFSET} ${73 + OFFSET} A ${RADIUS} ${RADIUS} 0 1 1 ${73 + OFFSET} ${73 + OFFSET}`
</script>

<template>
  <div class="kcal-header">
    <KcalStat class="kcal-header__side" :value="remaining" :label="remainingLabel" />
    <div class="kcal-header__ring">
      <svg
        class="kcal-header__gauge"
        width="146"
        height="146"
        viewBox="0 0 146 146"
        fill="none"
        aria-hidden="true"
      >
        <path class="kcal-header__track" :d="ARC_PATH" :stroke-width="STROKE" stroke-linecap="round" />
        <path
          v-if="percent > 0"
          class="kcal-header__progress"
          :d="ARC_PATH"
          :stroke-width="STROKE"
          stroke-linecap="round"
          pathLength="100"
          :stroke-dasharray="`${percent} 100`"
        />
      </svg>
      <KcalStat class="kcal-header__consumed" size="md" :value="consumed" :label="consumedLabel" />
    </div>
    <KcalStat class="kcal-header__side" :value="goal" :label="goalLabel" />
  </div>
</template>

<style scoped>
.kcal-header {
  display: grid;
  grid-template-columns: 1fr 150px 1fr;
  align-items: center;
  width: 100%;
}

.kcal-header__ring {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 150px;
  height: 149px;
}

.kcal-header__gauge {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.kcal-header__track {
  stroke: var(--color-neutral-bar);
}

.kcal-header__progress {
  stroke: var(--color-nutrient-kcal);
}

.kcal-header__consumed {
  position: relative;
}
</style>
