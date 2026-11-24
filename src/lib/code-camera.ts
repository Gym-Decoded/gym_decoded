import { onBeforeUnmount, ref, type Ref } from 'vue'
import { createCodeReader, type CodeKind } from './barcode'

const SCAN_INTERVAL = 150

export function useCodeCamera(
  video: Ref<HTMLVideoElement | null>,
  kind: CodeKind,
  onCode: (code: string) => boolean,
) {
  const state = ref<'starting' | 'scanning' | 'off'>('off')
  const error = ref<string | null>(null)
  let run = 0
  let stream: MediaStream | null = null
  let preview: HTMLVideoElement | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    run++
    clearTimeout(timer)
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
    if (preview) preview.srcObject = null
    preview = null
    state.value = 'off'
  }

  function fail(current: number, reason: unknown) {
    if (current !== run) return
    stop()
    const name = reason instanceof DOMException ? reason.name : ''
    error.value =
      name === 'NotAllowedError'
        ? 'Povol přístup ke kameře v nastavení prohlížeče.'
        : name === 'NotFoundError'
          ? 'Zařízení nemá dostupnou kameru.'
          : 'Kameru se nepodařilo spustit nebo se přerušilo skenování.'
  }

  async function start() {
    stop()
    error.value = null
    const element = video.value
    if (!element || !navigator.mediaDevices?.getUserMedia) {
      error.value = 'Kamera v tomto prohlížeči není dostupná.'
      return
    }
    preview = element
    state.value = 'starting'
    const current = run
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      })
      if (current !== run) {
        input.getTracks().forEach((track) => track.stop())
        return
      }
      stream = input
      input.getVideoTracks()[0]?.addEventListener('ended', () => fail(current, null), { once: true })
      element.srcObject = input
      await element.play()
      if (current !== run) return
      state.value = 'scanning'

      const read = await createCodeReader(kind)
      const scan = async () => {
        if (current !== run) return
        try {
          if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && element.videoWidth) {
            const code = await read(element)
            if (current !== run) return
            if (code && onCode(code)) {
              stop()
              return
            }
          }
          timer = setTimeout(() => void scan(), SCAN_INTERVAL)
        } catch (reason) {
          fail(current, reason)
        }
      }
      void scan()
    } catch (reason) {
      fail(current, reason)
    }
  }

  onBeforeUnmount(stop)
  return { state, error, start, stop }
}
