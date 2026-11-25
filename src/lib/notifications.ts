import { readonly, shallowRef } from 'vue'
import type { FriendRequestItem } from './api/social'

interface Notice {
  tone: 'success' | 'danger' | 'info'
  title: string
  detail?: string
  action?: { label: string; run: () => void }
  friendRequest?: FriendRequestItem
  durationMs?: number
}

const notices = shallowRef<Array<Notice & { id: number }>>([])
export const notifications = readonly(notices)
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let nextId = 0

export function dismissNotification(id: number) {
  const timer = timers.get(id)
  if (timer === undefined) return
  clearTimeout(timer)
  timers.delete(id)
  notices.value = notices.value.filter((notice) => notice.id !== id)
}

export function showNotification(notice: Notice) {
  if (notices.value.length === 3) {
    const oldest = notices.value.find((item) => !item.action && !item.friendRequest) ?? notices.value[0]!
    dismissNotification(oldest.id)
  }
  const id = ++nextId
  notices.value = [...notices.value, { ...notice, id }]
  timers.set(id, setTimeout(() => dismissNotification(id), notice.durationMs ?? (notice.action || notice.friendRequest ? 8000 : 5000)))
  return id
}

export function clearNotifications() {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  notices.value = []
}
