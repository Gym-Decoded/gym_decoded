import { plural } from './format'

export type RecoveryStatus = 'ready' | 'almost' | 'resting'

export interface RecoveryInfo {
  status: RecoveryStatus
  daysLeft: number
  label: string
}

const DAY = 86_400

/** Remaining recovery → status (#42): green "Připraveno", yellow exactly one day left, red two or more. */
export function recoveryInfo(readyAt: string | null, now: number = Date.now()): RecoveryInfo {
  const remaining = readyAt ? Math.max(0, (new Date(readyAt).getTime() - now) / 1000) : 0
  const daysLeft = Math.ceil(remaining / DAY)
  if (daysLeft <= 0) return { status: 'ready', daysLeft: 0, label: 'Připraveno' }
  const verb = daysLeft >= 2 && daysLeft <= 4 ? 'Zbývají' : 'Zbývá'
  return {
    status: daysLeft === 1 ? 'almost' : 'resting',
    daysLeft,
    label: `${verb} ${daysLeft} ${plural(daysLeft, 'den', 'dny', 'dní')}`,
  }
}

const collator = new Intl.Collator('cs', { sensitivity: 'base', numeric: true })

/** Ready routines first, then the rest; each group ordered by Czech name. */
export function sortByReadiness<T extends { name: string; ready_at: string | null }>(items: T[], now: number = Date.now()): T[] {
  return [...items].sort((a, b) => {
    const ra = recoveryInfo(a.ready_at, now).status === 'ready' ? 0 : 1
    const rb = recoveryInfo(b.ready_at, now).status === 'ready' ? 0 : 1
    return ra - rb || collator.compare(a.name, b.name)
  })
}

export function recoveryLengthLabel(hours: number): string {
  const days = Math.round(hours / 24)
  return `${days} ${plural(days, 'den', 'dny', 'dní')}`
}
