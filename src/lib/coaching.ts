import { onScopeDispose, watch } from 'vue'
import { getCoaching, type CoachingAccess } from './api/coaching'
import { useLoader } from './mutation'
import { useSession } from './session'

export const COACHING_ACCESS_LABELS: Record<CoachingAccess, string> = {
  none: 'Bez přístupu',
  read: 'Jen prohlížet',
  write: 'Prohlížet a zapisovat',
}

export function useCoachingOverview() {
  const { userId } = useSession()
  const overview = useLoader(() => userId.value ? getCoaching() : Promise.resolve(null))
  watch(userId, () => {
    overview.data.value = null
    void overview.reload()
  }, { immediate: true, flush: 'sync' })
  refreshCoachingWhileVisible(overview.reload)
  return overview
}

export function refreshCoachingWhileVisible(reload: () => void) {
  function refresh() {
    if (document.visibilityState === 'visible') reload()
  }
  document.addEventListener('visibilitychange', refresh)
  const timer = window.setInterval(refresh, 30_000)
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', refresh)
    window.clearInterval(timer)
  })
}
