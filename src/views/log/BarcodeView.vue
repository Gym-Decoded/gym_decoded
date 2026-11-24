<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import { useSession } from '../../lib/session'
import { createBarcodeReader } from '../../lib/barcode'
import { errorMessage } from '../../lib/errors'
import { isIsoDate } from '../../lib/dates'
import { MEAL_ORDER, searchFoodsByBarcode, type BarcodeFood } from '../../lib/api/diary'

const route = useRoute()
const { today } = useSession()

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const meal = computed(() => MEAL_ORDER.find((option) => option === route.query.cast) ?? 'snack')
const diaryQuery = computed(() => `den=${day.value}&cast=${meal.value}`)
const searchPath = computed(() => `/zapis/jidlo?${diaryQuery.value}`)

const CODE_PATTERN = /^\d{6,14}$/
const SCAN_INTERVAL = 150
const video = ref<HTMLVideoElement | null>(null)
const camera = ref<'starting' | 'scanning' | 'off'>('starting')
const cameraError = ref<string | null>(null)
const manualCode = ref('')
const manualError = ref<string | null>(null)
const scannedCode = ref('')
const matches = shallowRef<BarcodeFood[]>([])
const lookupBusy = ref(false)
const lookupError = ref<string | null>(null)

let cameraRun = 0
let stream: MediaStream | null = null
let scanTimer: ReturnType<typeof setTimeout> | undefined
let lookupRequest: AbortController | undefined

function stopCamera() {
  cameraRun++
  clearTimeout(scanTimer)
  stream?.getTracks().forEach((track) => track.stop())
  stream = null
  if (video.value) video.value.srcObject = null
  camera.value = 'off'
}

async function lookup(value: string) {
  const code = value.replace(/\D/g, '')
  manualError.value = null
  if (!CODE_PATTERN.test(code)) {
    manualError.value = 'Čárový kód musí mít 6–14 číslic.'
    return
  }

  stopCamera()
  cameraError.value = null
  lookupRequest?.abort()
  const request = new AbortController()
  lookupRequest = request
  scannedCode.value = code
  matches.value = []
  lookupError.value = null
  lookupBusy.value = true

  try {
    const foods = await searchFoodsByBarcode(code, request.signal)
    if (!request.signal.aborted) matches.value = foods
  } catch (error) {
    if (!request.signal.aborted) lookupError.value = errorMessage(error, 'Potraviny se nepodařilo vyhledat.')
  } finally {
    if (!request.signal.aborted) lookupBusy.value = false
  }
}

function cameraFailed(run: number, reason: unknown) {
  if (run !== cameraRun) return
  stopCamera()
  const name = reason instanceof DOMException ? reason.name : ''
  cameraError.value =
    name === 'NotAllowedError'
      ? 'Povol přístup ke kameře v nastavení prohlížeče.'
      : name === 'NotFoundError'
        ? 'Zařízení nemá dostupnou kameru.'
        : 'Kameru se nepodařilo spustit nebo se přerušilo skenování.'
}

async function startCamera() {
  stopCamera()
  cameraError.value = null
  manualError.value = null
  scannedCode.value = ''
  matches.value = []
  lookupError.value = null
  const preview = video.value
  if (!preview || !navigator.mediaDevices?.getUserMedia) {
    cameraError.value = 'Kamera v tomto prohlížeči není dostupná.'
    return
  }

  camera.value = 'starting'
  const run = cameraRun
  try {
    const input = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
      audio: false,
    })
    if (run !== cameraRun) {
      input.getTracks().forEach((track) => track.stop())
      return
    }

    stream = input
    input.getVideoTracks()[0]?.addEventListener('ended', () => cameraFailed(run, null), { once: true })
    preview.srcObject = input
    await preview.play()
    if (run !== cameraRun) return
    camera.value = 'scanning'

    const readBarcode = await createBarcodeReader()
    const scan = async () => {
      if (run !== cameraRun) return
      try {
        if (preview.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && preview.videoWidth) {
          const code = await readBarcode(preview)
          if (run !== cameraRun) return
          if (code && CODE_PATTERN.test(code)) {
            void lookup(code)
            return
          }
        }
        scanTimer = setTimeout(() => void scan(), SCAN_INTERVAL)
      } catch (error) {
        cameraFailed(run, error)
      }
    }
    void scan()
  } catch (error) {
    cameraFailed(run, error)
  }
}

onMounted(() => void startCamera())
onBeforeUnmount(() => {
  stopCamera()
  lookupRequest?.abort()
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Čárový kód" :back="searchPath" back-label="Zpět k hledání" />

    <div v-show="camera !== 'off'" class="barcode__preview">
      <video ref="video" muted playsinline aria-label="Náhled kamery" />
      <div v-if="camera === 'scanning'" class="barcode__guide" aria-hidden="true" />
      <p class="barcode__hint text-body-sm" role="status">
        {{ camera === 'starting' ? 'Spouštím kameru…' : 'Namiř kameru na čárový kód.' }}
      </p>
    </div>

    <p v-if="cameraError" class="notice notice--warning text-body-sm" role="alert">{{ cameraError }}</p>

    <section v-if="scannedCode" class="card" aria-labelledby="barcode-results" aria-live="polite">
      <h2 id="barcode-results" class="text-body-md-semibold">Výsledky skenování</h2>
      <p class="muted text-body-xs">Kód {{ scannedCode }}</p>
      <PageState
        :loading="lookupBusy"
        :error="lookupError"
        :empty="!matches.length"
        loading-text="Hledám potraviny…"
        empty-title="Pro tento kód jsme nenašli žádnou potravinu."
        @retry="lookup(scannedCode)"
      >
        <ul class="list-reset">
          <li v-for="food in matches" :key="food.id" class="list-row">
            <RouterLink :to="`/zapis/potravina/${food.id}?${diaryQuery}`" class="barcode__match">
              <FoodImage :src="food.image_url" :size="48" />
              <span class="barcode__match-text">
                <span class="text-body-sm-semibold">{{ food.name }}</span>
                <span v-if="food.brand || food.quantity_text || food.owner_id" class="muted text-body-xs">
                  {{ [food.brand, food.quantity_text, food.owner_id ? 'vlastní' : null].filter(Boolean).join(' · ') }}
                </span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <FoodImageCredit v-if="matches.some((food) => food.image_url)" />
      </PageState>
    </section>

    <div class="row">
      <AppButton :variant="camera === 'off' && !matches.length ? 'primary' : 'secondary'" :to="searchPath">Hledat podle názvu</AppButton>
      <AppButton v-if="camera === 'off' && !lookupBusy" variant="secondary" @click="startCamera">Skenovat znovu</AppButton>
      <AppButton v-if="scannedCode && !lookupBusy && !lookupError && !matches.length" variant="text" :to="`/zapis/vlastni-potravina?${diaryQuery}&kod=${scannedCode}`">
        Vytvořit vlastní potravinu
      </AppButton>
    </div>

    <details v-if="camera === 'off' && !matches.length" class="card">
      <summary class="text-body-sm-semibold">Zadat kód ručně</summary>
      <form class="stack-sm barcode__manual" novalidate @submit.prevent="lookup(manualCode)">
        <AppField v-model="manualCode" label="Čárový kód" inputmode="numeric" autocomplete="off" :maxlength="14" :error="manualError" />
        <AppButton type="submit" :busy="lookupBusy">Vyhledat</AppButton>
      </form>
    </details>
  </div>
</template>

<style scoped>
.barcode__preview {
  position: relative;
  display: grid;
  place-items: center;
  height: clamp(230px, 54dvh, 460px);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-primary-900);
}

.barcode__preview video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.barcode__guide {
  position: relative;
  width: min(76%, 340px);
  height: 28%;
  border: 2px solid var(--color-white);
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 100vmax rgb(0 0 0 / 34%);
}

.barcode__hint {
  position: absolute;
  right: var(--space-lg);
  bottom: var(--space-lg);
  left: var(--space-lg);
  justify-self: center;
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-md);
  background: rgb(0 0 0 / 75%);
  color: var(--color-white);
  text-align: center;
}

.barcode__match {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.barcode__match:hover,
.barcode__match:focus-visible {
  text-decoration: underline;
}

.barcode__match-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.barcode__manual {
  margin-top: var(--space-md);
}
</style>
