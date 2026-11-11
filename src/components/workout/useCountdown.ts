import { onBeforeUnmount, watch, type Ref } from 'vue'

interface CountdownOptions {
  /** Remaining whole seconds (usually a `defineModel` ref). */
  remaining: Ref<number>
  running: Ref<boolean>
  /** Real-time length of one countdown step (1 s in production). */
  intervalMs: Ref<number>
  onStep?: (steps: number) => void
  onFinish: () => void
}

/**
 * Decrements `remaining` while `running`. Elapsed steps are derived from the monotonic
 * `performance.now()` clock, so throttled/suspended intervals catch up instead of drifting.
 * Pausing keeps the remaining value; changing it from outside restarts the countdown from there.
 */
export function useCountdown({ remaining, running, intervalMs, onStep, onFinish }: CountdownOptions) {
  let timer: ReturnType<typeof setInterval> | undefined
  let startedAt = 0
  let startValue = 0
  let expected = remaining.value

  function stop() {
    if (timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  }

  function tick() {
    const elapsedSteps = Math.floor((performance.now() - startedAt) / intervalMs.value)
    const next = Math.max(0, startValue - elapsedSteps)
    if (next >= remaining.value) return
    const steps = remaining.value - next
    expected = next
    remaining.value = next
    onStep?.(steps)
    if (next === 0) {
      stop()
      onFinish()
    }
  }

  function start() {
    stop()
    expected = remaining.value
    if (remaining.value <= 0) return
    startedAt = performance.now()
    startValue = remaining.value
    timer = setInterval(tick, intervalMs.value)
  }

  watch(
    [running, intervalMs],
    ([isRunning]) => (isRunning ? start() : stop()),
    { immediate: true },
  )

  watch(remaining, (value) => {
    if (value !== expected && running.value) start()
    expected = value
  })

  onBeforeUnmount(stop)
}
