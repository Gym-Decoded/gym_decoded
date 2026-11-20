<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import QRCode from 'qrcode'
import CommunityAddMethodTabs from '../../components/community/CommunityAddMethodTabs.vue'
import CommunitySearchField from '../../components/community/CommunitySearchField.vue'
import CommunityQrInvite from '../../components/community/CommunityQrInvite.vue'
import type { CommunityAddMethod } from '../../components/community/community'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { APP_URL } from '../../lib/config'
import { searchProfiles, sendFriendRequest, respondFriendRequest, type ProfileCard } from '../../lib/api/social'

const router = useRouter()
const { profile } = useSession()

const method = ref<CommunityAddMethod>('search')
const query = ref('')
const results = ref<ProfileCard[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const searched = ref('')
let controller: AbortController | null = null
let timer: ReturnType<typeof setTimeout> | undefined

async function search() {
  const term = query.value.trim()
  controller?.abort()
  if (term.length < 2) {
    results.value = []
    searched.value = ''
    return
  }
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = null
  try {
    const rows = await searchProfiles(term, current.signal)
    if (current.signal.aborted) return
    results.value = rows
    searched.value = term
  } catch (e) {
    if (!current.signal.aborted) error.value = errorMessage(e, 'Hledání se nepovedlo.')
  } finally {
    if (controller === current) loading.value = false
  }
}

watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => void search(), 300)
})

const busyId = ref<string | null>(null)
const actionError = ref<string | null>(null)
async function add(card: ProfileCard) {
  busyId.value = card.id
  actionError.value = null
  try {
    if (card.relationship === 'request_received' && card.request_id) await respondFriendRequest(card.request_id, true)
    else await sendFriendRequest(card.id)
    await search()
  } catch (e) {
    actionError.value = errorMessage(e)
  } finally {
    busyId.value = null
  }
}

const RELATION_LABELS: Record<ProfileCard['relationship'], string> = {
  none: 'Přidat',
  request_sent: 'Žádost odeslána',
  request_received: 'Přijmout žádost',
  friend: 'Přátelé',
  self: 'Ty',
}

// QR invite --------------------------------------------------------------------------
const inviteUrl = computed(() => (profile.value ? `${APP_URL}/pozvanka/${profile.value.invite_code}` : ''))
const qrSrc = ref('')
watch(
  inviteUrl,
  async (url) => {
    qrSrc.value = url ? await QRCode.toDataURL(url, { margin: 1, width: 240, errorCorrectionLevel: 'M' }) : ''
  },
  { immediate: true },
)
const copied = ref(false)
async function copyLink() {
  try {
    await navigator.clipboard.writeText(inviteUrl.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    copied.value = false
  }
}

// Scanning: camera on mobile, image upload on desktop, typed code as a fallback.
const scanError = ref<string | null>(null)
const manualCode = ref('')
const video = ref<HTMLVideoElement | null>(null)
const scanning = ref(false)
let stream: MediaStream | null = null
let frame = 0

function codeFrom(text: string): string | null {
  const match = text.trim().match(/(?:\/pozvanka\/)?([A-Za-z0-9]{6,12})\/?$/)
  return match ? match[1]!.toUpperCase() : null
}

function openInvite(text: string) {
  const code = codeFrom(text)
  if (!code) {
    scanError.value = 'Kód nebo odkaz pozvánky není platný.'
    return
  }
  stopCamera()
  void router.push(`/pozvanka/${code}`)
}

const detectorSupported = typeof window !== 'undefined' && 'BarcodeDetector' in window

function stopCamera() {
  cancelAnimationFrame(frame)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  scanning.value = false
}

async function scanCamera() {
  scanError.value = null
  if (!detectorSupported || !navigator.mediaDevices?.getUserMedia) {
    scanError.value = 'Prohlížeč neumí číst QR kódy kamerou. Nahraj obrázek nebo zadej kód.'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
    scanning.value = true
    await new Promise((r) => requestAnimationFrame(r))
    video.value!.srcObject = stream
    await video.value!.play()
    const detector = new window.BarcodeDetector!({ formats: ['qr_code'] })
    const tick = async () => {
      if (!scanning.value || !video.value) return
      const found = await detector.detect(video.value).catch(() => [])
      if (found[0]) return openInvite(found[0].rawValue)
      frame = requestAnimationFrame(() => void tick())
    }
    frame = requestAnimationFrame(() => void tick())
  } catch (e) {
    stopCamera()
    scanError.value =
      (e as DOMException).name === 'NotAllowedError'
        ? 'Přístup ke kameře je zamítnutý. Nahraj obrázek s kódem nebo zadej kód ručně.'
        : 'Kameru se nepodařilo spustit.'
  }
}

async function scanImage(event: Event) {
  scanError.value = null
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (!detectorSupported) {
    scanError.value = 'Prohlížeč neumí číst QR kódy z obrázku. Zadej kód ručně.'
    return
  }
  try {
    const bitmap = await createImageBitmap(file)
    const found = await new window.BarcodeDetector!({ formats: ['qr_code'] }).detect(bitmap)
    if (found[0]) openInvite(found[0].rawValue)
    else scanError.value = 'Na obrázku jsme QR kód nenašli.'
  } catch {
    scanError.value = 'Obrázek se nepodařilo přečíst.'
  }
}

onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
  stopCamera()
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Přidat přítele" back="/komunita" back-label="Komunita" />
    <CommunityAddMethodTabs v-model="method" label="Způsob přidání" />

    <template v-if="method === 'search'">
      <CommunitySearchField v-model="query" label="Hledat podle jména nebo uživatelského jména" placeholder="Jméno nebo @přezdívka" @clear="query = ''" />
      <p v-if="actionError" class="danger-text text-body-sm" role="alert">{{ actionError }}</p>
      <section v-if="query.trim().length >= 2" class="card" aria-live="polite">
        <PageState :loading="loading && !results.length" :error="error" :empty="!loading && searched === query.trim() && !results.length" empty-title="Nikoho jsme nenašli" @retry="search">
          <ul class="list-reset">
            <li v-for="r in results" :key="r.id" class="list-row">
              <span>
                <span class="text-body-sm-semibold">{{ r.display_name || r.username }}</span>
                <span class="muted text-body-xs"> @{{ r.username }}</span>
              </span>
              <AppButton
                :variant="r.relationship === 'none' || r.relationship === 'request_received' ? 'primary' : 'secondary'"
                :disabled="r.relationship === 'friend' || r.relationship === 'request_sent' || r.relationship === 'self'"
                :busy="busyId === r.id"
                @click="add(r)"
              >
                {{ RELATION_LABELS[r.relationship] }}
              </AppButton>
            </li>
          </ul>
        </PageState>
      </section>
      <p v-else class="muted text-body-sm">Zadej alespoň 2 znaky. Ve výsledcích se zobrazí jen jméno a uživatelské jméno.</p>
    </template>

    <template v-else>
      <div class="grid-2">
        <section class="card">
          <CommunityQrInvite
            title="Můj QR kód"
            :name="profile?.display_name || profile?.username || ''"
            :handle="`@${profile?.username ?? ''}`"
            hint="Ukaž kód kamarádovi nebo mu pošli odkaz."
            :qr-src="qrSrc"
          />
          <AppField :model-value="inviteUrl" label="Odkaz pozvánky" disabled />
          <AppButton variant="secondary" @click="copyLink">{{ copied ? 'Zkopírováno' : 'Zkopírovat odkaz' }}</AppButton>
        </section>
        <section class="card" aria-labelledby="scan-title">
          <h2 id="scan-title" class="text-body-md-semibold">Načíst kód přítele</h2>
          <video v-show="scanning" ref="video" class="qr-video" muted playsinline aria-label="Náhled kamery" />
          <div class="form-actions">
            <AppButton v-if="!scanning" @click="scanCamera">Skenovat kamerou</AppButton>
            <AppButton v-else variant="secondary" @click="stopCamera">Zastavit kameru</AppButton>
            <label class="app-upload">
              <span class="text-body-sm-semibold">Nahrát obrázek s kódem</span>
              <input type="file" accept="image/*" @change="scanImage" />
            </label>
          </div>
          <form class="stack-sm" @submit.prevent="openInvite(manualCode)">
            <AppField v-model="manualCode" label="Kód nebo odkaz pozvánky" />
            <AppButton type="submit" variant="secondary">Otevřít pozvánku</AppButton>
          </form>
          <p v-if="scanError" class="danger-text text-body-sm" role="alert">{{ scanError }}</p>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.qr-video {
  width: 100%;
  max-height: 280px;
  border-radius: var(--radius-md);
  background: #000;
}

.app-upload {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}
</style>
