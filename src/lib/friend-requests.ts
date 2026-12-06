import { inject, provide, reactive, ref, watch, type InjectionKey } from 'vue'
import FriendRequestNotice from '../components/community/FriendRequestNotice.vue'
import { supabase } from '../utils/supabase'
import { getFriendRequests, respondFriendRequest } from './api/social'
import { useLoader } from './mutation'
import { dismissNotification, notifications, showNotification } from './notifications'
import { useSession } from './session'
import { readUserItem, writeUserItem } from './storage'

// Realtime announces new requests; the poll only covers a dropped Realtime connection.
const REQUEST_REFRESH_MS = 60_000
const SEEN_REQUESTS = 'seen-friend-requests'
const requestsKey: InjectionKey<ReturnType<typeof createFriendRequests>> = Symbol('friendRequests')
const NOTICE_PREFIX = 'friend-request:'
const noticeKey = (requestId: number) => `${NOTICE_PREFIX}${requestId}`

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
    const channel = supabase
      .channel(`friend-requests:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_requests', filter: `addressee_id=eq.${id}` }, () => void requests.reload())
      // Changes made before the channel (re)joined were not broadcast, so read the current state once it has.
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void requests.reload()
      })
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    onCleanup(() => {
      clearInterval(timer)
      void supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    })
  }, { immediate: true })

  watch(requests.data, (data) => {
    const id = userId.value
    if (!id || !data || document.hidden) return
    const ids = new Set(data.received.map((request) => request.request_id))
    const current = new Set(data.received.map((request) => noticeKey(request.request_id)))
    for (const notice of notifications.value) {
      if (notice.key?.startsWith(NOTICE_PREFIX) && !current.has(notice.key)) dismissNotification(notice.id)
    }
    const incoming = data.received.filter((request) => !seen.has(request.request_id))
    if (incoming.length || seen.size !== ids.size) {
      seen = ids
      writeUserItem(id, SEEN_REQUESTS, [...ids])
    }

    // The API orders requests newest first. Keep the newest notices when several arrive at once.
    for (const request of incoming.reverse()) {
      showNotification({ tone: 'info', key: noticeKey(request.request_id), component: FriendRequestNotice, props: { request } })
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
