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

/** Desktop / Statistics weight chart – the same component with `layout="desktop"` at 650 px. */
const meta = {
  title: 'Statistics/StatisticsWeightChartDesktop',
  component: StatisticsWeightChart,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=246-4161' },
  },
  argTypes: {
    metric: { control: 'inline-radio', options: ['bodyweight', 'e1rm'] },
  },
  args: { metric: 'bodyweight', layout: 'desktop', points: SAMPLE_BODYWEIGHT_POINTS },
  decorators: [() => ({ template: '<div style="width: 650px"><story /></div>' })],
} satisfies Meta<typeof StatisticsWeightChart>

export default meta
type Story = StoryObj<typeof meta>

const texts = (root: HTMLElement, selector: string) =>
  Array.from(root.querySelectorAll(selector)).map((el) => el.textContent?.trim())

/** Metric=Tělesná váha */
export const BodyWeight: Story = {
  play: async ({ canvas, canvasElement }) => {
    const card = canvasElement.querySelector('.statistics-weight-chart') as HTMLElement
    await expect(card).toHaveClass('statistics-weight-chart--desktop')
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(card).borderRadius).toBe('16px')
    await expect(card.getBoundingClientRect().width).toBe(650)

    await expect(canvas.getByText('Tělesná hmotnost')).toBeInTheDocument()
    await expect(canvas.getByText('72,4 kg')).toBeInTheDocument()

    // Figma desktop plot: grid lines start at 82.65 px and are 527.84 px wide inside the 618 px content box.
    const grid = canvasElement.querySelector('.statistics-weight-chart__grid-line') as HTMLElement
    const plot = canvasElement.querySelector('.statistics-weight-chart__plot') as HTMLElement
    await expect(grid.getBoundingClientRect().width).toBeCloseTo(527.84, 0)
    await expect(grid.getBoundingClientRect().left - plot.getBoundingClientRect().left).toBeCloseTo(82.65, 0)
    await expect(canvasElement.querySelectorAll('.statistics-weight-chart__dot')).toHaveLength(10)
  },
}

/** Metric=Dřep */
export const Squat: Story = {
  args: { metric: 'e1rm', points: SAMPLE_SQUAT_E1RM_POINTS },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('26,7 kg')).toBeInTheDocument()
    await expect(canvas.getByText('e1RM (kg)')).toBeInTheDocument()
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['30', '25', '20', '15', '10'])
  },
}

/** Metric=Kliky */
export const PushUps: Story = {
  args: { metric: 'e1rm', points: [], dateFrom: SAMPLE_DATE_FROM, dateTo: SAMPLE_DATE_TO },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('e1RM není k dispozici')).toBeInTheDocument()
    await expect(canvas.getByText('Chybí použitelná zátěž.')).toBeInTheDocument()
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['—', '—', '—', '—', '—'])
    await expect(canvasElement.querySelector('.statistics-weight-chart__dot')).toBeNull()
  },
}

/** Metric=Přítahy */
export const PullUps: Story = {
  args: { metric: 'e1rm', points: SAMPLE_PULL_UP_E1RM_POINTS },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('43,4 kg')).toBeInTheDocument()
    await expect(texts(canvasElement, '.statistics-weight-chart__y-label')).toEqual(['45', '40', '35', '30', '25'])
    await expect(texts(canvasElement, '.statistics-weight-chart__x-label')).toEqual(['20. 10.', '26. 10.', '1. 11.', '7. 11.'])
  },
}
