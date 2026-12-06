/** Pure statistics helpers shared by the screens and unit tests (#23, #24, #25). */
import { diffDays } from './dates'

export interface DayValue {
  day: string
  value: number | null
}

/** Mean over days that have a value; days without data are excluded, never counted as zero. */
export function averageOfLogged(values: DayValue[]): number | null {
  const logged = values.filter((v) => v.value != null) as { day: string; value: number }[]
  if (!logged.length) return null
  return logged.reduce((sum, v) => sum + v.value, 0) / logged.length
}

/**
 * Trailing moving average over calendar days (default 7): for each measured day the mean of all
 * measurements in the window ending that day. Missing days are skipped, not treated as zero.
 */
export function movingAverage(points: { date: string; value: number }[], windowDays = 7): { date: string; value: number }[] {
  return points.map((p) => {
    const inWindow = points.filter((q) => {
      const age = diffDays(p.date, q.date)
      return age >= 0 && age < windowDays
    })
    return { date: p.date, value: inWindow.reduce((s, q) => s + q.value, 0) / inWindow.length }
  })
}
