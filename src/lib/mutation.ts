import { computed, ref, shallowRef } from 'vue'
import { errorMessage, isNetworkError } from './errors'
import { newRequestId } from './storage'

export type MutationState = 'idle' | 'pending' | 'saved' | 'error'

const RETRY_DELAYS_MS = [600, 1800]

/**
 * Runs a write with a client request id so the server can deduplicate retries (#11, #16, #20, #31).
 * The id is reused only while `run` repeats the same arguments; success or different arguments issue a new one,
 * so a retry with edited values is never answered with the row stored by an earlier attempt.
 */
export function useMutation<TArgs extends unknown[], TResult>(
  action: (requestId: string, ...args: TArgs) => Promise<TResult>,
  fallbackError?: string,
) {
  const state = ref<MutationState>('idle')
  const error = ref<string | null>(null)
  let requestId = newRequestId()
  let requestArgs: string | null = null

  async function run(...args: TArgs): Promise<TResult | undefined> {
    if (state.value === 'pending') return undefined
    const key = JSON.stringify(args)
    if (requestArgs !== null && requestArgs !== key) requestId = newRequestId()
    requestArgs = key
    state.value = 'pending'
    error.value = null
    for (let attempt = 0; ; attempt++) {
      try {
        const result = await action(requestId, ...args)
        state.value = 'saved'
        requestId = newRequestId()
        requestArgs = null
        return result
      } catch (e) {
        if (isNetworkError(e) && attempt < RETRY_DELAYS_MS.length) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]))
          continue
        }
        state.value = 'error'
        error.value = errorMessage(e, fallbackError)
        return undefined
      }
    }
  }

  function reset() {
    state.value = 'idle'
    error.value = null
    requestId = newRequestId()
    requestArgs = null
  }

  return { state, error, run, reset }
}

/**
 * Busy / error state of a one-off action that needs no request id (delete, toggle, sign-in).
 * `run` resolves to whether the action succeeded; a call while busy is ignored.
 */
export function useAction<TArgs extends unknown[]>(action: (...args: TArgs) => Promise<unknown>, fallbackError?: string) {
  const busy = ref(false)
  const error = ref<string | null>(null)

  async function run(...args: TArgs): Promise<boolean> {
    if (busy.value) return false
    busy.value = true
    error.value = null
    try {
      await action(...args)
      return true
    } catch (e) {
      error.value = errorMessage(e, fallbackError)
      return false
    } finally {
      busy.value = false
    }
  }

  return { busy, error, run }
}

/**
 * A confirm dialog bound to one target, e.g. the row being renamed or deleted: the dialog is open while a target is set,
 * and a successful `confirm` closes it.
 */
export function useTargetDialog<T, TArgs extends unknown[] = []>(
  action: (target: T, ...args: TArgs) => Promise<unknown>,
  fallbackError?: string,
) {
  const target = shallowRef<T | null>(null)
  const open = computed({
    get: () => target.value !== null,
    set: (value) => {
      if (!value) target.value = null
    },
  })
  const { busy, error, run } = useAction(action, fallbackError)

  function show(value: T) {
    error.value = null
    target.value = value
  }

  async function confirm(...args: TArgs): Promise<boolean> {
    const value = target.value
    if (value === null || !(await run(value, ...args))) return false
    target.value = null
    return true
  }

  return { target, open, busy, error, show, confirm }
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
