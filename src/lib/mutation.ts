import { ref, shallowRef } from 'vue'
import { errorMessage, isNetworkError } from './errors'
import { newRequestId } from './storage'

export type MutationState = 'idle' | 'pending' | 'saved' | 'error'

const RETRY_DELAYS_MS = [600, 1800]

/**
 * Runs a write with a client request id that stays the same across automatic and manual retries,
 * so the server can deduplicate it (#11, #16, #20, #31). A new id is issued only after success.
 */
export function useMutation<TArgs extends unknown[], TResult>(
  action: (requestId: string, ...args: TArgs) => Promise<TResult>,
) {
  const state = ref<MutationState>('idle')
  const error = ref<string | null>(null)
  let requestId = newRequestId()

  async function run(...args: TArgs): Promise<TResult | undefined> {
    if (state.value === 'pending') return undefined
    state.value = 'pending'
    error.value = null
    for (let attempt = 0; ; attempt++) {
      try {
        const result = await action(requestId, ...args)
        state.value = 'saved'
        requestId = newRequestId()
        return result
      } catch (e) {
        if (isNetworkError(e) && attempt < RETRY_DELAYS_MS.length) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]))
          continue
        }
        state.value = 'error'
        error.value = errorMessage(e)
        return undefined
      }
    }
  }

  function reset() {
    state.value = 'idle'
    error.value = null
    requestId = newRequestId()
  }

  return { state, error, run, reset }
}

/** Loader with loading / error / retry state shared by every screen. */
export function useLoader<T>(load: () => Promise<T>) {
  const data = shallowRef<T | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  let token = 0

  async function reload(): Promise<void> {
    const current = ++token
    loading.value = true
    error.value = null
    try {
      const result = await load()
      if (current === token) data.value = result
    } catch (e) {
      if (current === token) error.value = errorMessage(e, 'Data se nepodařilo načíst.')
    } finally {
      if (current === token) loading.value = false
    }
  }

  return { data, loading, error, reload }
}
