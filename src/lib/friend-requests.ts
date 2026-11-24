import { watch } from 'vue'
import { getFriendRequests } from './api/social'
import { useLoader } from './mutation'
import { useSession } from './session'

const REQUEST_REFRESH_MS = 3000

export function useFriendRequests(active = () => true) {
  const { userId } = useSession()
  const requests = useLoader(() => userId.value && active() ? getFriendRequests() : Promise.resolve(null))

  watch([userId, active], ([id, enabled], previous, onCleanup) => {
    const accountChanged = id !== previous?.[0]
    if (accountChanged) requests.data.value = null
    if (accountChanged || (id && enabled)) void requests.reload()
    if (!id || !enabled) return

    function refresh() {
      if (!document.hidden && !requests.loading.value) void requests.reload()
    }

    const timer = setInterval(refresh, REQUEST_REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    onCleanup(() => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    })
  }, { immediate: true })

  return requests
}
