<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import AppButton from '../app/AppButton.vue'
import { useCameraPreview } from '../../lib/camera-preview'
import { captureWorkoutPhoto } from '../../lib/workout-share'

const emit = defineEmits<{ capture: [photo: Blob]; cancel: [] }>()
const panel = useTemplateRef('panel')
const video = useTemplateRef('video')
const { state, error, start, stop } = useCameraPreview(video, 'Kameru se nepodařilo spustit nebo se přerušil obraz.')
const capturing = ref(false)

async function takePhoto() {
  if (state.value !== 'ready' || !video.value) return
  capturing.value = true
  try {
    const result = captureWorkoutPhoto(video.value)
    stop()
    const photo = await result
    if (panel.value) emit('capture', photo)
  } catch {
    error.value = 'Fotku se nepodařilo pořídit. Zkus to znovu.'
  } finally {
    capturing.value = false
  }
}

onMounted(() => {
  panel.value?.focus()
  void start()
})
</script>

<template>
  <div ref="panel" class="stack-sm" tabindex="-1">
    <div v-show="state !== 'off'" class="workout-camera__preview">
      <video ref="video" muted playsinline aria-label="Náhled kamery" />
      <p v-if="state === 'starting'" class="workout-camera__status text-body-sm" role="status">Spouštím kameru…</p>
    </div>
    <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
    <AppButton v-if="state !== 'off' || capturing" block :busy="state === 'starting' || capturing" @click="takePhoto">
      {{ capturing ? 'Zpracovávám fotku…' : 'Pořídit fotku' }}
    </AppButton>
    <AppButton v-else block @click="start">Zkusit znovu</AppButton>
    <AppButton variant="secondary" block @click="$emit('cancel')">Zpět ke sdílení</AppButton>
  </div>
</template>

<style scoped>
.workout-camera__preview {
  position: relative;
  display: grid;
  place-items: center;
  height: clamp(180px, 50dvh, 360px);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: #10213b;
}

.workout-camera__preview video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.workout-camera__status {
  position: relative;
  color: #fff;
}
</style>
