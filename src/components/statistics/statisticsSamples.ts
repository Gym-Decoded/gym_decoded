import type { ChartPoint } from './statistics'

const SAMPLE_DATES = [
  '2026-10-20',
  '2026-10-22',
  '2026-10-24',
  '2026-10-26',
  '2026-10-28',
  '2026-10-30',
  '2026-11-01',
  '2026-11-03',
  '2026-11-05',
  '2026-11-07',
]

const toPoints = (values: number[]): ChartPoint[] =>
  values.map((value, i) => ({ date: SAMPLE_DATES[i] ?? SAMPLE_DATES[0]!, value }))

/** Illustrative daily records matching the Figma prototype (10 records, 20. 10. – 7. 11. 2026). */
export const SAMPLE_BODYWEIGHT_POINTS = toPoints([73.6, 73.5, 73.1, 73.2, 73.0, 72.9, 72.8, 72.5, 72.6, 72.4])
export const SAMPLE_SQUAT_E1RM_POINTS = toPoints([10.8, 13.3, 14.4, 16.7, 20, 21.6, 23.3, 25.2, 24.8, 26.7])
export const SAMPLE_PULL_UP_E1RM_POINTS = toPoints([28.8, 30, 33.3, 36, 36.7, 37.2, 40, 40.4, 43.3, 43.4])
export const SAMPLE_DATE_FROM = SAMPLE_DATES[0]!
export const SAMPLE_DATE_TO = SAMPLE_DATES[SAMPLE_DATES.length - 1]!
