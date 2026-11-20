<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { isIsoDate } from '../../lib/dates'
import { getFoodByBarcode } from '../../lib/api/diary'

interface DetectedBarcode {
  rawValue: string
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>
}
declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike
  }
}

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const meal = computed(() => (typeof route.query.cast === 'string' ? route.query.cast : 'snack'))

const video = ref<HTMLVideoElement | null>(null)
const scanning = ref(false)
const cameraError = ref<string | null>(null)
const manualCode = ref('')
const lookupBusy = ref(false)
const notFound = ref<string | null>(null)
const lookupError = ref<string | null>(null)

const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia
let stream: MediaStream | null = null
let frame = 0
let lastCode = ''
let handled = false

function stopCamera() {
  cancelAnimationFrame(frame)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  scanning.value = false
}

async function startCamera() {
  cameraError.value = null
  notFound.value = null
  handled = false
  lastCode = ''
  if (!supported) {
    cameraError.value = 'Tento prohlížeč neumí číst čárové kódy z kamery. Zadej kód ručně.'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    scanning.value = true
    await new Promise((resolve) => requestAnimationFrame(resolve))
    if (!video.value) return
    video.value.srcObject = stream
    await video.value.play()
    const detector = new window.BarcodeDetector!({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
    const tick = async () => {
      if (!scanning.value || !video.value || handled) return
      try {
        const codes = await detector.detect(video.value)
        const code = codes[0]?.rawValue
        // The same frame can be decoded many times; only the first distinct code triggers a lookup.
        if (code && code !== lastCode) {
          lastCode = code
          handled = true
          stopCamera()
          await lookup(code)
          return
        }
      } catch {
        // keep scanning
      }
      frame = requestAnimationFrame(() => void tick())
    }
    frame = requestAnimationFrame(() => void tick())
  } catch (e) {
    stopCamera()
    const name = (e as DOMException).name
    cameraError.value =
      name === 'NotAllowedError'
        ? 'Přístup ke kameře je zamítnutý. Povol ho v nastavení prohlížeče, nebo zadej kód ručně.'
        : name === 'NotFoundError'
          ? 'Zařízení nemá dostupnou kameru. Zadej kód ručně.'
          : 'Kameru se nepodařilo spustit. Zadej kód ručně.'
  }
}

async function lookup(code: string) {
  notFound.value = null
  lookupError.value = null
  const clean = code.replace(/\D/g, '')
  if (clean.length < 6 || clean.length > 14) {
    lookupError.value = 'Čárový kód musí mít 6–14 číslic.'
    return
  }
  lookupBusy.value = true
  try {
    const food = await getFoodByBarcode(clean)
    if (food) await router.push({ path: `/zapis/potravina/${food.id}`, query: { den: day.value, cast: meal.value } })
    else notFound.value = clean
  } catch (e) {
    lookupError.value = errorMessage(e, 'Vyhledání kódu se nepovedlo.')
  } finally {
    lookupBusy.value = false
  }
}

onBeforeUnmount(stopCamera)
</script>

<template>
  <div class="stack">
    <PageHeader title="Čárový kód" :back="`/zapis/jidlo?den=${day}&cast=${meal}`" back-label="Hledání" />

    <section class="card" aria-labelledby="camera-title">
      <h2 id="camera-title" class="text-body-md-semibold">Naskenovat kamerou</h2>
      <video v-show="scanning" ref="video" class="barcode__video" muted playsinline aria-label="Náhled kamery" />
      <p v-if="cameraError" class="notice notice--warning text-body-sm" role="alert">{{ cameraError }}</p>
      <div class="row">
        <AppButton v-if="!scanning" @click="startCamera">Spustit kameru</AppButton>
        <AppButton v-else variant="secondary" @click="stopCamera">Zastavit kameru</AppButton>
      </div>
      <p class="muted text-body-xs">Kamera funguje jen přes HTTPS. Po načtení kódu se hned vypne.</p>
    </section>

    <form class="card" novalidate @submit.prevent="lookup(manualCode)">
      <h2 class="text-body-md-semibold">Zadat ručně</h2>
      <AppField v-model="manualCode" label="Čárový kód" inputmode="numeric" autocomplete="off" :maxlength="14" hint="Úvodní nuly se zachovají." />
      <AppButton type="submit" :busy="lookupBusy">Vyhledat</AppButton>
      <p v-if="lookupError" class="danger-text text-body-sm" role="alert">{{ lookupError }}</p>
    </form>

    <section v-if="notFound" class="card" role="status">
      <p class="text-body-md-semibold">Kód {{ notFound }} v katalogu nemáme</p>
      <p class="muted text-body-sm">Nic jsme nezapsali. Vyber, jak pokračovat:</p>
      <div class="form-actions">
        <AppButton variant="secondary" @click="startCamera">Skenovat znovu</AppButton>
        <AppButton variant="secondary" :to="`/zapis/jidlo?den=${day}&cast=${meal}`">Hledat podle názvu</AppButton>
        <AppButton :to="`/zapis/vlastni-potravina?den=${day}&cast=${meal}&kod=${notFound}`">Vytvořit vlastní potravinu</AppButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.barcode__video {
  width: 100%;
  max-height: 320px;
  border-radius: var(--radius-md);
  background: #000;
  object-fit: cover;
}
</style>
