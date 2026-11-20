/** Pure statistics helpers shared by the screens and unit tests (#23, #24, #25). */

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
  const toDay = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000
  return points.map((p) => {
    const end = toDay(p.date)
    const inWindow = points.filter((q) => {
      const d = toDay(q.date)
      return d <= end && d > end - windowDays
    })
    return { date: p.date, value: inWindow.reduce((s, q) => s + q.value, 0) / inWindow.length }
  })
}

/** Brzycki estimate; null outside its valid domain (no external load or 1–36 reps). */
export function brzycki(loadKg: number, reps: number): number | null {
  if (!(loadKg > 0) || !Number.isInteger(reps) || reps < 1 || reps > 36) return null
  return (loadKg * 36) / (37 - reps)
}
