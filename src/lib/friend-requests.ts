import { inject, provide, reactive, ref, watch, type InjectionKey } from 'vue'
import { getFriendRequests, respondFriendRequest } from './api/social'
import { useLoader } from './mutation'
import { dismissNotification, notifications, showNotification } from './notifications'
import { useSession } from './session'
import { readUserItem, writeUserItem } from './storage'

const REQUEST_REFRESH_MS = 3000
const SEEN_REQUESTS = 'seen-friend-requests'
const requestsKey: InjectionKey<ReturnType<typeof createFriendRequests>> = Symbol('friendRequests')

function createFriendRequests() {
  const { userId } = useSession()
  const requests = useLoader(() => userId.value ? getFriendRequests() : Promise.resolve(null))
  const responding = reactive(new Set<number>())
  const accepted = ref(0)
  let seen = new Set<number>()

  watch(userId, (id, _, onCleanup) => {
    const saved = readUserItem<number[]>(id ?? undefined, SEEN_REQUESTS)
    seen = new Set(Array.isArray(saved) ? saved : [])
    responding.clear()
    requests.data.value = null
    void requests.reload()
    if (!id) return
    function refresh() {
      if (!document.hidden && navigator.onLine && !requests.loading.value) void requests.reload()
    }

    const timer = setInterval(refresh, REQUEST_REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    onCleanup(() => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    })
  }, { immediate: true })

  watch(requests.data, (data) => {
    const id = userId.value
    if (!id || !data || document.hidden) return
    const ids = new Set(data.received.map((request) => request.request_id))
    for (const notice of notifications.value) {
      if (notice.friendRequest && !ids.has(notice.friendRequest.request_id)) dismissNotification(notice.id)
    }
    const incoming = data.received.filter((request) => !seen.has(request.request_id))
    if (incoming.length || seen.size !== ids.size) {
      seen = ids
      writeUserItem(id, SEEN_REQUESTS, [...ids])
    }

    // The API orders requests newest first. Keep the newest notices when several arrive at once.
    for (const request of incoming.reverse()) {
      showNotification({ tone: 'info', title: 'Nová žádost o přátelství', friendRequest: request })
    }
  })

  async function respond(requestId: number, accept: boolean) {
    const id = userId.value
    if (!id || responding.has(requestId)) return
    responding.add(requestId)
    try {
      const result = await respondFriendRequest(requestId, accept)
      if (userId.value !== id) return
      if (requests.data.value) {
        requests.data.value = {
          ...requests.data.value,
          received: requests.data.value.received.filter((request) => request.request_id !== requestId),
        }
      }
      if (result?.status === 'accepted') accepted.value++
      void requests.reload()
      return Boolean(result?.id)
    } finally {
      if (userId.value === id) responding.delete(requestId)
    }
  }

  return { ...requests, respond, responding, accepted }
}

export function provideFriendRequests() {
  provide(requestsKey, createFriendRequests())
}

export function useFriendRequests() {
  return inject(requestsKey)!
}
