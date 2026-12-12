import { computed, onBeforeUnmount, type Ref } from 'vue'
import { createCodeReader, type CodeKind } from './barcode'
import { useCameraPreview } from './camera-preview'

const SCAN_INTERVAL = 150

export function useCodeCamera(
  video: Ref<HTMLVideoElement | null>,
  kind: CodeKind,
  onCode: (code: string) => boolean,
) {
  const unavailableMessage = 'Kameru se nepodařilo spustit nebo se přerušilo skenování.'
  const camera = useCameraPreview(video, unavailableMessage)
  const state = computed(() => camera.state.value === 'ready' ? 'scanning' : camera.state.value)
  let run = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    run++
    clearTimeout(timer)
    camera.stop()
  }

  function fail(current: number) {
    if (current !== run || camera.state.value !== 'ready') return
    stop()
    camera.error.value = unavailableMessage
  }

  async function start() {
    stop()
    const current = run
    const element = await camera.start()
    if (!element || current !== run) return

    try {
      const read = await createCodeReader(kind)
      const scan = async () => {
        if (current !== run || camera.state.value !== 'ready') return
        try {
          if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && element.videoWidth) {
            const code = await read(element)
            if (current !== run || camera.state.value !== 'ready') return
            if (code && onCode(code)) {
              stop()
              return
            }
          }
          timer = setTimeout(() => void scan(), SCAN_INTERVAL)
        } catch {
          fail(current)
        }
      }
      void scan()
    } catch {
      fail(current)
    }
  }

  onBeforeUnmount(stop)
  return { state, error: camera.error, start, stop }
}
