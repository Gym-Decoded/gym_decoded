import { markRaw, readonly, shallowRef, type Component } from 'vue'

interface NoticeBase {
  tone: 'success' | 'danger' | 'info'
  durationMs?: number
  /** Lets the module that showed the notice find it again, e.g. to withdraw it. */
  key?: string
}

export interface MessageNotice extends NoticeBase {
  title: string
  detail?: string
  action?: { label: string; run: () => void }
}

/** A notice with its own content and controls; the component receives `noticeId` besides `props`. */
export interface ComponentNotice extends NoticeBase {
  component: Component
  props: Record<string, unknown>
}

export type Notice = MessageNotice | ComponentNotice
export type ShownNotice = Notice & { id: number }

const notices = shallowRef<ShownNotice[]>([])
export const notifications = readonly(notices)
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let nextId = 0

/** Notices with something to act on stay longer and are the last to make room for new ones. */
const isInteractive = (notice: Notice) => 'component' in notice || Boolean(notice.action)

export function dismissNotification(id: number) {
  const timer = timers.get(id)
  if (timer === undefined) return
  clearTimeout(timer)
  timers.delete(id)
  notices.value = notices.value.filter((notice) => notice.id !== id)
}

export function showNotification(notice: Notice) {
  if (notices.value.length === 3) {
    const oldest = notices.value.find((item) => !isInteractive(item)) ?? notices.value[0]!
    dismissNotification(oldest.id)
  }
  const id = ++nextId
  const shown = 'component' in notice ? { ...notice, component: markRaw(notice.component), id } : { ...notice, id }
  notices.value = [...notices.value, shown]
  timers.set(id, setTimeout(() => dismissNotification(id), notice.durationMs ?? (isInteractive(notice) ? 8000 : 5000)))
  return id
}

export function clearNotifications() {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  notices.value = []
}
