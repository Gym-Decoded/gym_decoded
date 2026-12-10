<script setup lang="ts">
import { computed } from 'vue'
import { addDays, diffDays, formatDate, formatDayMonth } from '../../lib/dates'
import { kg, num } from '../../lib/format'
import type { ChartPoint } from './statistics'

type Metric = 'bodyweight' | 'e1rm'

const props = withDefaults(
  defineProps<{
    /** Body weight in kg, or Brzycki e1RM of a specific exercise. */
    metric?: Metric
    /** Daily records (best set per day for e1RM). Order does not matter. */
    points: ChartPoint[]
    /** The dashboard supplies its own heading and summary. */
    layout?: 'mobile' | 'desktop' | 'dashboard'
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
const INTERVALS = 4
const NICE_FACTORS = [1, 2, 2.5, 5]

const round = (value: number) => Number(value.toFixed(10))
const EPOCH = '1970-01-01'
const dayNumber = (iso: string) => diffDays(iso, EPOCH)

const copy = computed(() => COPY[props.metric])
const dashboard = computed(() => props.layout === 'dashboard')

const sorted = computed(() =>
  props.points
    .filter((p) => Number.isFinite(p.value))
    .map((p) => ({ ...p, day: dayNumber(p.date) }))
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

const yFraction = (value: number) => {
  const { min, max } = yScale.value
  return 1 - (value - min) / (max - min || 1)
}
const plotTop = (fraction: number) => `calc(var(--plot-top) + var(--plot-height) * ${fraction})`

const yTicks = computed(() => {
  const { min, max, step } = yScale.value
  const count = Math.max(1, Math.round((max - min) / step)) + 1
  return Array.from({ length: count }, (_, i) => {
    const value = round(max - i * step)
    return { fraction: yFraction(value), label: hasData.value ? num(value) : '—' }
  })
})

const xDomain = computed(() => {
  const fromIso = props.dateFrom ?? sorted.value[0]?.date
  const toIso = props.dateTo ?? latest.value?.date
  if (!fromIso || !toIso) return null
  const from = dayNumber(fromIso)
  const to = dayNumber(toIso)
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
  if (span <= 0) return [{ fraction: 0.5, label: formatDayMonth(addDays(EPOCH, domain.from)) }]
  return Array.from({ length: INTERVALS }, (_, i) => {
    const day = domain.from + Math.round((span * i) / (INTERVALS - 1))
    return { fraction: xFraction(day), label: formatDayMonth(addDays(EPOCH, day)) }
  })
})

const plotted = computed(() =>
  sorted.value.map((p) => ({
    date: p.date,
    value: p.value,
    x: xFraction(p.day) * 100,
    y: yFraction(p.value) * 100,
  })),
)

const polylinePoints = computed(() => plotted.value.map((p) => `${p.x},${p.y}`).join(' '))
const areaPoints = computed(() => {
  const first = plotted.value[0]
  const last = plotted.value.at(-1)
  return first && last ? `${first.x},100 ${polylinePoints.value} ${last.x},100` : ''
})

const latestLabel = computed(() => kg(latest.value?.value))

const ariaLabel = computed(() => {
  const first = sorted.value[0]
  if (!first || !latest.value) return `${copy.value.title} v čase: ${props.emptyTitle ?? copy.value.emptyTitle}`
  return `${copy.value.title} v čase: ${sorted.value.length} záznamů od ${formatDate(first.date)} do ${formatDate(latest.value.date)}, poslední ${latestLabel.value}`
})

const xLeft = (fraction: number) => `calc(var(--plot-left) + var(--plot-width) * ${fraction})`

// Figma places each date in a 42 px box centred under its record, kept inside the chart (first one starts at 37 px).
const X_LABEL_BOX = 42
const xLabelLeft = (fraction: number) =>
  `clamp(calc(var(--plot-left) - 7px), calc(${xLeft(fraction)} - ${X_LABEL_BOX / 2}px), calc(100% - ${X_LABEL_BOX}px))`
</script>

<template>
  <section
    class="statistics-weight-chart"
    :class="`statistics-weight-chart--${layout}`"
    :style="{ '--plot-left-default': `${PLOT_LEFT}%`, '--plot-width-default': `${PLOT_WIDTH}%` }"
  >
    <header v-if="!dashboard" class="statistics-weight-chart__header">
      <p class="statistics-weight-chart__title text-body-xs">{{ copy.title }}</p>
      <p class="statistics-weight-chart__latest text-heading-sm-m">{{ latestLabel }}</p>
    </header>

    <div class="statistics-weight-chart__plot" role="img" :aria-label="ariaLabel">
      <p class="statistics-weight-chart__axis-unit text-body-xs">{{ copy.axis }}</p>

      <template v-for="tick in yTicks" :key="tick.fraction">
        <span class="statistics-weight-chart__y-label text-body-xs" :style="{ top: plotTop(tick.fraction) }">
          {{ tick.label }}
        </span>
        <span
          class="statistics-weight-chart__grid-line"
          :style="{ top: plotTop(tick.fraction) }"
        />
      </template>

      <div
        v-if="hasData"
        class="statistics-weight-chart__series"
      >
        <svg class="statistics-weight-chart__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon v-if="dashboard && plotted.length > 1" :points="areaPoints" />
          <polyline :points="polylinePoints" vector-effect="non-scaling-stroke" />
        </svg>
        <span
          v-for="point in plotted"
          :key="point.date"
          class="statistics-weight-chart__dot"
          :class="{ 'statistics-weight-chart__dot--latest': dashboard && point.date === latest?.date }"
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
      <p v-if="!dashboard" class="statistics-weight-chart__x-axis text-body-xs">Čas</p>

      <div v-if="!hasData" class="statistics-weight-chart__empty text-body-xs" :style="{ left: xLeft(0.5) }">
        <p>{{ emptyTitle ?? copy.emptyTitle }}</p>
        <p>{{ emptyText ?? copy.emptyText }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.statistics-weight-chart {
  --plot-left: var(--plot-left-default);
  --plot-width: var(--plot-width-default);
  --plot-top: 24px;
  --plot-height: 138px;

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

.statistics-weight-chart--dashboard {
  --plot-left: 42px;
  --plot-width: calc(100% - var(--plot-left) - 8px);
  --plot-height: 180px;
  --chart-line: var(--desktop-primary);

  padding: 0;
  background: transparent;
}

@media (width < 600px) {
  .statistics-weight-chart--dashboard {
    --plot-height: 150px;
  }
}

.statistics-weight-chart--dashboard .statistics-weight-chart__plot {
  height: calc(var(--plot-height) + 60px);
  color: var(--color-neutral-strong);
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
  transform: translateY(-50%);
}

.statistics-weight-chart__grid-line {
  position: absolute;
  left: var(--plot-left);
  width: var(--plot-width);
  height: 1px;
  background: var(--color-neutral-200);
}

.statistics-weight-chart__series {
  position: absolute;
  top: var(--plot-top);
  left: var(--plot-left);
  width: var(--plot-width);
  height: var(--plot-height);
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
  stroke: var(--chart-line, var(--color-primary-main));
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.statistics-weight-chart__line polygon {
  fill: var(--color-primary-400);
  fill-opacity: 0.1;
}

.statistics-weight-chart__dot {
  position: absolute;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--chart-line, var(--color-primary-main));
  transform: translate(-50%, -50%);
}

.statistics-weight-chart__dot--latest {
  width: 10px;
  height: 10px;
  border: 2px solid var(--color-surface);
  box-shadow: 0 0 0 1px var(--chart-line, var(--color-primary-main));
}

.statistics-weight-chart__x-label {
  top: calc(var(--plot-height) + 38px);
  min-width: 42px;
}

.statistics-weight-chart__x-axis {
  top: 198px;
  left: 50%;
  transform: translateX(-50%);
}

.statistics-weight-chart__empty {
  top: 80px;
  width: var(--plot-width);
  transform: translateX(-50%);
  text-align: center;
}

@media (prefers-reduced-motion: no-preference) {
  .statistics-weight-chart__series {
    animation: weight-series-appear 300ms cubic-bezier(0.2, 0.75, 0.3, 1);
  }

  @keyframes weight-series-appear {
    from {
      clip-path: inset(-8px 90% -8px -8px);
      opacity: 0.4;
    }

    to {
      clip-path: inset(-8px);
    }
  }
}
</style>
