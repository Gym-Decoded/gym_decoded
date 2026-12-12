import { onBeforeUnmount, ref, type Ref } from 'vue'

export function useCameraPreview(video: Ref<HTMLVideoElement | null>, unavailableMessage: string) {
  const state = ref<'off' | 'starting' | 'ready'>('off')
  const error = ref<string | null>(null)
  let run = 0
  let stream: MediaStream | null = null
  let preview: HTMLVideoElement | null = null

  function stop() {
    run++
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
          : unavailableMessage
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
      state.value = 'ready'
      return element
    } catch (reason) {
      fail(current, reason)
    }
  }

  onBeforeUnmount(stop)
  return { state, error, start, stop }
}
