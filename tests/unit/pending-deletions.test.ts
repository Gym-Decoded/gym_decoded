import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ deleteEntry: vi.fn(), deleteGroup: vi.fn() }))
const hooks = vi.hoisted(() => ({ beforeSignOut: [] as (() => Promise<void>)[], reset: [] as (() => void)[] }))

vi.mock('../../src/lib/api/diary', () => api)
vi.mock('../../src/lib/session', async () => {
  const { ref } = await import('vue')
  return {
    useSession: () => ({ userId: ref('u1') }),
    onBeforeSignOut: (listener: () => Promise<void>) => hooks.beforeSignOut.push(listener),
    onUserReset: (listener: () => void) => hooks.reset.push(listener),
  }
})

const STORAGE_KEY = 'gd:u1:diary-deletes'
const store = new Map<string, string>()
const oats = { id: 7, type: 'entry' as const, name: 'Ovesná kaše' }

async function load() {
  const deletions = await import('../../src/components/nutrition/pending-deletions')
  const notices = await import('../../src/lib/notifications')
  const settled = vi.fn()
  return { ...deletions, notices, settled, queue: deletions.usePendingDeletions(settled) }
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  store.clear()
  hooks.beforeSignOut.length = 0
  hooks.reset.length = 0
  api.deleteEntry.mockReset().mockResolvedValue(undefined)
  api.deleteGroup.mockReset().mockResolvedValue(undefined)
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('pending diary deletions (#12)', () => {
  it('hides the item at once and deletes it on the server when the undo window ends', async () => {
    const { queue, settled } = await load()
    queue.schedule(oats)
    expect(queue.isPending(oats)).toBe(true)
    expect(JSON.parse(store.get(STORAGE_KEY)!)).toEqual([oats])

    await vi.advanceTimersByTimeAsync(4999)
    expect(api.deleteEntry).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(api.deleteEntry).toHaveBeenCalledExactlyOnceWith(7)
    expect(queue.isPending(oats)).toBe(false)
    expect(settled).toHaveBeenCalledOnce()
    expect(store.has(STORAGE_KEY)).toBe(false)
  })

  it('restores the item from the notice without touching the server', async () => {
    const { queue, notices, settled } = await load()
    queue.schedule(oats)
    const notice = notices.notifications.value[0]!
    if (!('action' in notice) || !notice.action) throw new Error('missing undo action')
    notice.action.run()

    await vi.advanceTimersByTimeAsync(10_000)
    expect(queue.isPending(oats)).toBe(false)
    expect(api.deleteEntry).not.toHaveBeenCalled()
    expect(settled).not.toHaveBeenCalled()
    expect(notices.notifications.value).toHaveLength(0)
  })

  it('finishes the deletions left by a refresh when the app starts', async () => {
    store.set(STORAGE_KEY, JSON.stringify([{ id: 3, type: 'group' }]))
    let finish!: () => void
    api.deleteGroup.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    const { startPendingDeletions, queue, settled } = await load()

    startPendingDeletions()
    expect(queue.isPending({ id: 3, type: 'group' })).toBe(true)
    expect(api.deleteGroup).toHaveBeenCalledExactlyOnceWith(3)
    finish()
    await vi.waitFor(() => expect(settled).toHaveBeenCalledOnce())
    expect(queue.isPending({ id: 3, type: 'group' })).toBe(false)
  })

  it('deletes at once before sign-out and keeps the row hidden until the server answered', async () => {
    const { startPendingDeletions, queue } = await load()
    startPendingDeletions()
    queue.schedule(oats)

    await hooks.beforeSignOut[0]!()
    expect(api.deleteEntry).toHaveBeenCalledExactlyOnceWith(7)
    expect(queue.isPending(oats)).toBe(false)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(api.deleteEntry).toHaveBeenCalledOnce()
  })

  it('shows the item again with an error notice when the server deletion fails', async () => {
    api.deleteEntry.mockRejectedValue({ message: 'boom' })
    const { queue, notices, settled } = await load()
    queue.schedule(oats)

    await vi.advanceTimersByTimeAsync(5000)
    expect(queue.isPending(oats)).toBe(false)
    expect(settled).toHaveBeenCalledOnce()
    expect(notices.notifications.value.map((n) => 'title' in n && n.title)).toEqual(['„Ovesná kaše“ se nepodařilo smazat'])
  })
})
