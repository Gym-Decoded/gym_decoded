<script setup lang="ts">
import { computed } from 'vue'
import {
  dayNumberToIso,
  formatDate,
  formatDayMonth,
  formatKg,
  formatNumber,
  isoToDayNumber,
  type ChartPoint,
} from './statistics'
import { SAMPLE_BODYWEIGHT_POINTS } from './statisticsSamples'

type Metric = 'bodyweight' | 'e1rm'

const props = withDefaults(
  defineProps<{
    /** Body weight in kg, or Brzycki e1RM of a specific exercise. */
    metric?: Metric
    /** Daily records (best set per day for e1RM). Order does not matter. */
    points?: ChartPoint[]
    /** `desktop` uses the desktop surface/radius tokens (Figma 650 px variant). */
    layout?: 'mobile' | 'desktop'
    /** Explicit Y scale; when omitted a "nice" 4-interval scale is derived from the data. */
    yMin?: number
    yMax?: number
    yStep?: number
    /** X-axis range (ISO dates); defaults to the first/last record. */
    dateFrom?: string
    dateTo?: string
    emptyTitle?: string
    emptyText?: string
  }>(),
  {
    metric: 'bodyweight',
    points: () => SAMPLE_BODYWEIGHT_POINTS,
    layout: 'mobile',
    yMin: undefined,
    yMax: undefined,
    yStep: undefined,
    dateFrom: undefined,
    dateTo: undefined,
    emptyTitle: undefined,
    emptyText: undefined,
  },
)

const COPY: Record<Metric, { title: string; axis: string; emptyTitle: string; emptyText: string }> = {
  bodyweight: {
    title: 'Tělesná hmotnost',
    axis: 'kg',
    emptyTitle: 'Hmotnost není k dispozici',
    emptyText: 'Zatím žádný záznam.',
  },
  e1rm: {
    title: 'e1RM',
    axis: 'e1RM (kg)',
    emptyTitle: 'e1RM není k dispozici',
    emptyText: 'Chybí použitelná zátěž.',
  },
}

// Plot geometry mirrors the Figma frame (329 × 215): plot starts at 44 px and is 281 px wide.
const PLOT_LEFT = (44 / 329) * 100
const PLOT_WIDTH = (281 / 329) * 100
const GRID_TOP = 24
const PLOT_HEIGHT = 138
const INTERVALS = 4
const NICE_FACTORS = [1, 2, 2.5, 5]

const round = (value: number) => Number(value.toFixed(10))

const copy = computed(() => COPY[props.metric])

const sorted = computed(() =>
  props.points
    .filter((p) => Number.isFinite(p.value))
    .map((p) => ({ ...p, day: isoToDayNumber(p.date) }))
    .sort((a, b) => a.day - b.day),
)

const hasData = computed(() => sorted.value.length > 0)
const latest = computed(() => sorted.value[sorted.value.length - 1])

function niceScale(dataMin: number, dataMax: number) {
  let min = dataMin
  let max = dataMax
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1
    min -= pad
    max += pad
  }
  let exponent = Math.floor(Math.log10((max - min) / INTERVALS))
  for (;;) {
    for (const factor of NICE_FACTORS) {
      const step = round(factor * 10 ** exponent)
      const lo = round(Math.floor(round(min / step)) * step)
      if (lo + INTERVALS * step >= max) return { min: lo, max: round(lo + INTERVALS * step), step }
    }
    exponent += 1
  }
}

const yScale = computed(() => {
  const values = sorted.value.map((p) => p.value)
  const auto = values.length ? niceScale(Math.min(...values), Math.max(...values)) : { min: 0, max: 4, step: 1 }
  const min = props.yMin ?? auto.min
  const max = props.yMax ?? auto.max
  const step = props.yStep ?? (props.yMin !== undefined || props.yMax !== undefined ? (max - min) / INTERVALS : auto.step)
  return { min, max, step: step > 0 ? step : 1 }
})

const toTop = (value: number) => {
  const { min, max } = yScale.value
  return GRID_TOP + (1 - (value - min) / (max - min || 1)) * PLOT_HEIGHT
}

const yTicks = computed(() => {
  const { min, max, step } = yScale.value
  const count = Math.max(1, Math.round((max - min) / step)) + 1
  return Array.from({ length: count }, (_, i) => {
    const value = round(max - i * step)
    return { top: toTop(value), label: hasData.value ? formatNumber(value) : '—' }
  })
})

const xDomain = computed(() => {
  const fromIso = props.dateFrom ?? sorted.value[0]?.date
  const toIso = props.dateTo ?? latest.value?.date
  if (!fromIso || !toIso) return null
  const from = isoToDayNumber(fromIso)
  const to = isoToDayNumber(toIso)
  // A malformed date must not take the whole screen down with it.
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null
  return { from, to }
})

const xFraction = (day: number) => {
  const domain = xDomain.value
  if (!domain) return 0
  const span = domain.to - domain.from
  return span > 0 ? (day - domain.from) / span : 0.5
}

const xTicks = computed(() => {
  const domain = xDomain.value
  if (!domain) return []
  const span = domain.to - domain.from
  if (span <= 0) return [{ fraction: 0.5, label: formatDayMonth(dayNumberToIso(domain.from)) }]
  return Array.from({ length: INTERVALS }, (_, i) => {
    const day = domain.from + Math.round((span * i) / (INTERVALS - 1))
    return { fraction: xFraction(day), label: formatDayMonth(dayNumberToIso(day)) }
  })
})

const plotted = computed(() =>
  sorted.value.map((p) => ({
    date: p.date,
    value: p.value,
    x: xFraction(p.day) * 100,
    y: ((toTop(p.value) - GRID_TOP) / PLOT_HEIGHT) * 100,
  })),
)

const polylinePoints = computed(() => plotted.value.map((p) => `${p.x},${p.y}`).join(' '))

const latestLabel = computed(() => formatKg(latest.value?.value))

const ariaLabel = computed(() => {
  const first = sorted.value[0]
  if (!first || !latest.value) return `${copy.value.title} v čase: ${props.emptyTitle ?? copy.value.emptyTitle}`
  return `${copy.value.title} v čase: ${sorted.value.length} záznamů od ${formatDate(first.date)} do ${formatDate(latest.value.date)}, poslední ${latestLabel.value}`
})

const xLeft = (fraction: number) => `calc(${PLOT_LEFT}% + ${fraction * PLOT_WIDTH}%)`

// Figma places each date in a 42 px box centred under its record, kept inside the chart (first one starts at 37 px).
const X_LABEL_BOX = 42
const xLabelLeft = (fraction: number) =>
  `clamp(calc(${PLOT_LEFT}% - 7px), calc(${xLeft(fraction)} - ${X_LABEL_BOX / 2}px), calc(100% - ${X_LABEL_BOX}px))`
</script>

<template>
  <section class="statistics-weight-chart" :class="`statistics-weight-chart--${layout}`">
    <header class="statistics-weight-chart__header">
      <p class="statistics-weight-chart__title text-body-xs">{{ copy.title }}</p>
      <p class="statistics-weight-chart__latest text-heading-sm-m">{{ latestLabel }}</p>
    </header>

    <div class="statistics-weight-chart__plot" role="img" :aria-label="ariaLabel">
      <p class="statistics-weight-chart__axis-unit text-body-xs">{{ copy.axis }}</p>

      <template v-for="tick in yTicks" :key="tick.top">
        <span class="statistics-weight-chart__y-label text-body-xs" :style="{ top: `${tick.top - 7}px` }">
          {{ tick.label }}
        </span>
        <span
          class="statistics-weight-chart__grid-line"
          :style="{ top: `${tick.top}px`, left: `${PLOT_LEFT}%`, width: `${PLOT_WIDTH}%` }"
        />
      </template>

      <div
        v-if="hasData"
        class="statistics-weight-chart__series"
        :style="{ left: `${PLOT_LEFT}%`, width: `${PLOT_WIDTH}%`, top: `${GRID_TOP}px`, height: `${PLOT_HEIGHT}px` }"
      >
        <svg class="statistics-weight-chart__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline :points="polylinePoints" vector-effect="non-scaling-stroke" />
        </svg>
        <span
          v-for="point in plotted"
          :key="point.date"
          class="statistics-weight-chart__dot"
          :data-value="point.value"
          :style="{ left: `${point.x}%`, top: `${point.y}%` }"
        />
      </div>

      <span
        v-for="tick in xTicks"
        :key="tick.label"
        class="statistics-weight-chart__x-label text-body-xs"
        :style="{ left: xLabelLeft(tick.fraction) }"
      >
        {{ tick.label }}
      </span>
      <p class="statistics-weight-chart__x-axis text-body-xs">Čas</p>

      <div v-if="!hasData" class="statistics-weight-chart__empty text-body-xs" :style="{ left: xLeft(0.5), width: `${PLOT_WIDTH}%` }">
        <p>{{ emptyTitle ?? copy.emptyTitle }}</p>
        <p>{{ emptyText ?? copy.emptyText }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.statistics-weight-chart {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.statistics-weight-chart--desktop {
  border-radius: var(--desktop-radius);
  background: var(--desktop-surface);
}

.statistics-weight-chart__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.statistics-weight-chart__title {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-neutral-muted);
}

.statistics-weight-chart__latest {
  flex-shrink: 0;
  color: var(--color-primary-800);
  white-space: nowrap;
}

.statistics-weight-chart__plot {
  position: relative;
  height: 215px;
  overflow: hidden;
  color: var(--color-neutral-muted);
}

.statistics-weight-chart__axis-unit,
.statistics-weight-chart__y-label,
.statistics-weight-chart__x-label,
.statistics-weight-chart__x-axis,
.statistics-weight-chart__empty {
  position: absolute;
  white-space: nowrap;
}

.statistics-weight-chart__axis-unit {
  top: 0;
  left: 0;
}

.statistics-weight-chart__y-label {
  left: 0;
  width: 37px;
}

.statistics-weight-chart__grid-line {
  position: absolute;
  height: 1px;
  background: var(--color-neutral-200);
}

.statistics-weight-chart__series {
  position: absolute;
}

.statistics-weight-chart__line {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.statistics-weight-chart__line polyline {
  fill: none;
  stroke: var(--color-primary-main);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.statistics-weight-chart__dot {
  position: absolute;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-primary-main);
  transform: translate(-50%, -50%);
}

.statistics-weight-chart__x-label {
  top: 176px;
  min-width: 42px;
}

.statistics-weight-chart__x-axis {
  top: 198px;
  left: 50%;
  transform: translateX(-50%);
}

.statistics-weight-chart__empty {
  top: 80px;
  transform: translateX(-50%);
  text-align: center;
}
</style>
