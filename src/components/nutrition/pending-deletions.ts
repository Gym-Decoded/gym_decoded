import { effectScope, getCurrentScope, onScopeDispose, shallowReactive, watch } from 'vue'
import { deleteEntry, deleteGroup, type DiaryItem } from '../../lib/api/diary'
import { errorMessage } from '../../lib/errors'
import { dismissNotification, showNotification } from '../../lib/notifications'
import { onBeforeSignOut, onUserReset, useSession } from '../../lib/session'
import { readUserItem, writeUserItem } from '../../lib/storage'

/** A pending deletion (see CONTEXT.md): hidden at once, deleted on the server when its undo window ends. */
type Deletion = Pick<DiaryItem, 'id' | 'type' | 'name'>
type DeletionKey = Pick<Deletion, 'id' | 'type'>

interface Pending {
  item: Deletion
  userId: string
  timer: ReturnType<typeof setTimeout> | null
  noticeId: number | null
  /** Set once the server deletion started; the undo window is over. */
  done: Promise<void> | null
}

const UNDO_MS = 5000
const STORAGE_KEY = 'diary-deletes'

const pending = shallowReactive(new Map<string, Pending>())
const settledListeners = new Set<() => void>()
const { userId } = useSession()
let started = false

const keyOf = (item: DeletionKey) => `${item.type}:${item.id}`

function closeWindow(entry: Pending) {
  if (entry.timer !== null) clearTimeout(entry.timer)
  if (entry.noticeId !== null) dismissNotification(entry.noticeId)
  entry.timer = null
  entry.noticeId = null
}

// The queue survives a refresh in the tab's session storage; the next start deletes what it holds.
function persist(uid: string) {
  const items = [...pending.values()].filter((entry) => entry.userId === uid).map((entry) => entry.item)
  writeUserItem(uid, STORAGE_KEY, items.length ? items : null, 'session')
}

async function deleteOnServer(key: string, entry: Pending) {
  closeWindow(entry)
  const { item } = entry
  try {
    await (item.type === 'entry' ? deleteEntry(item.id) : deleteGroup(item.id))
  } catch (e) {
    if (userId.value === entry.userId) {
      showNotification({ tone: 'danger', title: `„${item.name}“ se nepodařilo smazat`, detail: errorMessage(e) })
    }
  } finally {
    // A sign-out may have dropped the queue meanwhile.
    if (pending.get(key) === entry) {
      pending.delete(key)
      persist(entry.userId)
    }
    settledListeners.forEach((listener) => listener())
  }
}

function commit(key: string): Promise<void> {
  const entry = pending.get(key)
  if (!entry) return Promise.resolve()
  entry.done ??= deleteOnServer(key, entry)
  return entry.done
}

function undo(key: string) {
  const entry = pending.get(key)
  if (!entry || entry.done) return
  closeWindow(entry)
  pending.delete(key)
  persist(entry.userId)
}

function recover(uid: string | null) {
  if (!uid) return
  const saved = readUserItem<(DeletionKey & { name?: string })[]>(uid, STORAGE_KEY, 'session')
  for (const item of Array.isArray(saved) ? saved : []) {
    const key = keyOf(item)
    if (pending.has(key)) continue
    pending.set(key, { item: { ...item, name: item.name ?? 'Záznam' }, userId: uid, timer: null, noticeId: null, done: null })
    void commit(key)
  }
}

function drop() {
  pending.forEach(closeWindow)
  pending.clear()
}

/** Deletes everything still waiting and resolves once the server answered, e.g. before the user signs out. */
export async function flushPendingDeletions(): Promise<void> {
  await Promise.all([...pending.keys()].map(commit))
}

/** Starts the app-wide queue: recovers deletions left by a refresh and finishes them on sign-out. */
export function startPendingDeletions() {
  if (started) return
  started = true
  effectScope(true).run(() => watch(userId, recover, { immediate: true }))
  onBeforeSignOut(flushPendingDeletions)
  onUserReset(drop)
}

/**
 * Pending deletions of diary items. `onSettled` runs after each server deletion, failed or not, so the caller
 * can reload what the server counts; it is unregistered together with the calling component.
 */
export function usePendingDeletions(onSettled?: () => void) {
  if (onSettled) {
    settledListeners.add(onSettled)
    if (getCurrentScope()) onScopeDispose(() => settledListeners.delete(onSettled))
  }

  function schedule(item: Deletion) {
    const key = keyOf(item)
    const uid = userId.value
    if (!uid || pending.has(key)) return
    const noticeId = showNotification({
      tone: 'danger',
      title: `„${item.name}“ smazáno`,
      action: { label: 'Vrátit zpět', run: () => undo(key) },
      durationMs: UNDO_MS,
    })
    const timer = setTimeout(() => void commit(key), UNDO_MS)
    pending.set(key, { item: { id: item.id, type: item.type, name: item.name }, userId: uid, timer, noticeId, done: null })
    persist(uid)
  }

  return { schedule, isPending: (item: DeletionKey) => pending.has(keyOf(item)) }
}
