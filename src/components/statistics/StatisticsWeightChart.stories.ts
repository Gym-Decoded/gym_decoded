import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import StatisticsWeightChart from './StatisticsWeightChart.vue'
import {
  SAMPLE_BODYWEIGHT_POINTS,
  SAMPLE_DATE_FROM,
  SAMPLE_DATE_TO,
  SAMPLE_PULL_UP_E1RM_POINTS,
  SAMPLE_SQUAT_E1RM_POINTS,
} from './statisticsSamples'

const meta = {
  title: 'Statistics/StatisticsWeightChart',
  component: StatisticsWeightChart,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=110-537' },
  },
  argTypes: {
    metric: { control: 'inline-radio', options: ['bodyweight', 'e1rm'] },
    layout: { control: 'inline-radio', options: ['mobile', 'desktop'] },
  },
  args: { metric: 'bodyweight', layout: 'mobile', points: SAMPLE_BODYWEIGHT_POINTS },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof StatisticsWeightChart>

export default meta
type Story = StoryObj<typeof meta>

const texts = (root: HTMLElement, selector: string) =>
  Array.from(root.querySelectorAll(selector)).map((el) => el.textContent?.trim())

const X_LABELS = ['20. 10.', '26. 10.', '1. 11.', '7. 11.']

/** Metric=Tělesná váha */
export const BodyWeight: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Tělesná hmotnost')).toBeInTheDocument()
    const latest = canvas.getByText('72,4 kg')
    await expect(getComputedStyle(latest).color).toBe('rgb(25, 74, 138)')
    await expect(canvas.getByText('kg')).toBeInTheDocument()
    await expect(canvas.getByText('Čas')).toBeInTheDocument()
    await expect(canvas.getByRole('img', { name: /Tělesná hmotnost v čase: 10 záznamů od 20\. 10\. 2026 do 7\. 11\. 2026/ })).toBeInTheDocument()

    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['74', '73,5', '73', '72,5', '72'])
    await expect(texts(canvasElement, '.statistics-weight-chart__x-label')).toEqual(X_LABELS)

    const card = canvasElement.querySelector('.statistics-weight-chart') as HTMLElement
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(248, 249, 252)')

    const dots = canvasElement.querySelectorAll<HTMLElement>('.statistics-weight-chart__dot')
    await expect(dots).toHaveLength(10)
    await expect(getComputedStyle(dots[0]!).backgroundColor).toBe('rgb(1, 103, 238)')

    // Plot area is 281 × 138 px inside the 329 px wide chart; first record 73,6 kg sits 27,6 px below the top grid line.
    const series = canvasElement.querySelector('.statistics-weight-chart__series') as HTMLElement
    const area = series.getBoundingClientRect()
    await expect(area.width).toBeCloseTo(281, 0)
    const first = dots[0]!.getBoundingClientRect()
    const last = dots[9]!.getBoundingClientRect()
    await expect(first.left + first.width / 2 - area.left).toBeCloseTo(0, 0)
    await expect(first.top + first.height / 2 - area.top).toBeCloseTo(27.6, 0)
    await expect(last.left + last.width / 2 - area.left).toBeCloseTo(281, 0)
    await expect(last.top + last.height / 2 - area.top).toBeCloseTo(110.4, 0)

    const line = canvasElement.querySelector('.statistics-weight-chart__line polyline') as SVGPolylineElement
    await expect(getComputedStyle(line).stroke).toBe('rgb(1, 103, 238)')
    await expect(line.getAttribute('points')?.split(' ')).toHaveLength(10)

    // Date labels sit in 42 px boxes centred under their record, clamped inside the chart (Figma: 37, 117, 209, 288).
    const plotLeft = (canvasElement.querySelector('.statistics-weight-chart__plot') as HTMLElement).getBoundingClientRect().left
    const lefts = Array.from(canvasElement.querySelectorAll('.statistics-weight-chart__x-label')).map(
      (el) => el.getBoundingClientRect().left - plotLeft,
    )
    for (const [i, expected] of [37, 116.7, 210.3, 287].entries()) {
      await expect(Math.abs(lefts[i]! - expected)).toBeLessThan(1)
    }
  },
}

/** Metric=Dřep */
export const Squat: Story = {
  args: { metric: 'e1rm', points: SAMPLE_SQUAT_E1RM_POINTS },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('e1RM')).toBeInTheDocument()
    await expect(canvas.getByText('26,7 kg')).toBeInTheDocument()
    await expect(canvas.getByText('e1RM (kg)')).toBeInTheDocument()
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['30', '25', '20', '15', '10'])
    await expect(texts(canvasElement, '.statistics-weight-chart__x-label')).toEqual(X_LABELS)
    await expect(canvasElement.querySelectorAll('.statistics-weight-chart__dot')).toHaveLength(10)
    await expect(canvasElement.querySelector('.statistics-weight-chart__empty')).toBeNull()
  },
}

/** Metric=Kliky – body-weight exercise without a usable load, so no e1RM. */
export const PushUps: Story = {
  args: { metric: 'e1rm', points: [], dateFrom: SAMPLE_DATE_FROM, dateTo: SAMPLE_DATE_TO },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('e1RM')).toBeInTheDocument()
    const latest = canvasElement.querySelector('.statistics-weight-chart__latest') as HTMLElement
    await expect(latest).toHaveTextContent('—')
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['—', '—', '—', '—', '—'])
    await expect(canvasElement.querySelectorAll('.statistics-weight-chart__grid-line')).toHaveLength(5)
    await expect(texts(canvasElement, '.statistics-weight-chart__x-label')).toEqual(X_LABELS)
    await expect(canvas.getByText('e1RM není k dispozici')).toBeInTheDocument()
    await expect(canvas.getByText('Chybí použitelná zátěž.')).toBeInTheDocument()
    await expect(canvasElement.querySelector('.statistics-weight-chart__dot')).toBeNull()
    await expect(canvas.getByRole('img', { name: 'e1RM v čase: e1RM není k dispozici' })).toBeInTheDocument()
  },
}

/** Metric=Přítahy */
export const PullUps: Story = {
  args: { metric: 'e1rm', points: SAMPLE_PULL_UP_E1RM_POINTS },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('43,4 kg')).toBeInTheDocument()
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['45', '40', '35', '30', '25'])
    await expect(canvasElement.querySelectorAll('.statistics-weight-chart__dot')).toHaveLength(10)
  },
}

export const ExplicitScale: Story = {
  args: { yMin: 70, yMax: 75, yStep: 1 },
  play: async ({ canvasElement }) => {
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['75', '74', '73', '72', '71', '70'])
    const grid = canvasElement.querySelectorAll<HTMLElement>('.statistics-weight-chart__grid-line')
    await expect(grid).toHaveLength(6)
    await expect(getComputedStyle(grid[0]!).top).toBe('24px')
    await expect(getComputedStyle(grid[5]!).top).toBe('162px')
  },
}

export const UnsortedPoints: Story = {
  args: {
    points: [
      { date: '2026-11-07', value: 72.4 },
      { date: '2026-10-20', value: 73.6 },
      { date: '2026-10-26', value: 73.2 },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('72,4 kg')).toBeInTheDocument()
    const values = Array.from(canvasElement.querySelectorAll<HTMLElement>('.statistics-weight-chart__dot')).map((d) => d.dataset.value)
    await expect(values).toEqual(['73.6', '73.2', '72.4'])
  },
}
