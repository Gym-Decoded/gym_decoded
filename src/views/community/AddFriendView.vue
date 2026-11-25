<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import QRCode from 'qrcode'
import CommunityAddMethodTabs from '../../components/community/CommunityAddMethodTabs.vue'
import CommunitySearchField from '../../components/community/CommunitySearchField.vue'
import CommunityQrInvite from '../../components/community/CommunityQrInvite.vue'
import CommunityScannerArea from '../../components/community/CommunityScannerArea.vue'
import type { CommunityAddMethod } from '../../components/community/community'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import UserAvatar from '../../components/app/UserAvatar.vue'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { APP_URL } from '../../lib/config'
import { createCodeReader } from '../../lib/barcode'
import { useCodeCamera } from '../../lib/code-camera'
import { useFriendRequests } from '../../lib/friend-requests'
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
const inviteUrl = computed(() => {
  if (!profile.value) return ''
  const { href } = router.resolve(`/pozvanka/${profile.value.invite_code}`)
  return new URL(href, APP_URL).href
})
const qrSrc = ref('')
const qrError = ref(false)
watch(
  inviteUrl,
  async (url, _, onCleanup) => {
    qrSrc.value = ''
    qrError.value = false
    if (!url) return
    let cancelled = false
    onCleanup(() => { cancelled = true })
    const qrUrl = new URL(url)
    qrUrl.searchParams.set('qr', '1')
    try {
      const image = await QRCode.toDataURL(qrUrl.href, { margin: 4, width: 276, errorCorrectionLevel: 'M' })
      if (!cancelled) qrSrc.value = image
    } catch {
      if (!cancelled) qrError.value = true
    }
  },
  { immediate: true },
)
const requests = useFriendRequests()
const receivedCount = computed(() => requests.data.value?.received.length ?? 0)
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

const scanError = ref<string | null>(null)
const manualCode = ref('')
const video = ref<HTMLVideoElement | null>(null)
let imageScan = 0

function codeFrom(text: string): string | null {
  const value = text.trim()
  if (/^[A-Za-z0-9]{6,12}$/.test(value)) return value.toUpperCase()
  try {
    const url = new URL(value, window.location.origin)
    if (url.origin !== window.location.origin && url.origin !== new URL(APP_URL).origin) return null
    return url.pathname.match(/\/pozvanka\/([A-Za-z0-9]{6,12})\/?$/)?.[1]?.toUpperCase() ?? null
  } catch {
    return null
  }
}

function openInvite(text: string, scanned = false) {
  const code = codeFrom(text)
  if (!code) {
    scanError.value = 'Kód nebo odkaz pozvánky není platný.'
    return false
  }
  stop()
  imageScan++
  void router.push({ path: `/pozvanka/${code}`, query: scanned ? { qr: '1' } : {} })
  return true
}

const { state: camera, error: cameraError, start, stop } = useCodeCamera(video, 'invite', (text) => openInvite(text, true))

function scanCamera() {
  imageScan++
  scanError.value = null
  void start()
}

async function scanImage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  stop()
  cameraError.value = null
  scanError.value = null
  const current = ++imageScan
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    const [read] = await Promise.all([createCodeReader('invite'), image.decode()])
    const code = await read(image)
    if (current !== imageScan) return
    if (code) openInvite(code, true)
    else scanError.value = 'Na obrázku jsme QR kód nenašli.'
  } catch {
    if (current === imageScan) scanError.value = 'Obrázek se nepodařilo přečíst.'
  } finally {
    URL.revokeObjectURL(url)
  }
}

watch(method, (value) => {
  if (value === 'qr') {
    scanCamera()
    return
  }
  stop()
  imageScan++
  scanError.value = null
  cameraError.value = null
}, { flush: 'post' })

onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
  imageScan++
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
              <div class="search-account">
                <UserAvatar :src="r.avatar_url" :name="r.display_name || r.username" :size="36" />
                <div class="search-account__text">
                  <p class="text-body-sm-semibold">{{ r.display_name || r.username }}</p>
                  <p class="muted text-body-xs">@{{ r.username }}</p>
                </div>
              </div>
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
      <p v-else class="muted text-body-sm">Zadej alespoň 2 znaky.</p>
    </template>

    <template v-else>
      <div class="grid-2">
        <section class="card" aria-labelledby="scan-title">
          <h2 id="scan-title" class="text-body-md-semibold">Načíst kód přítele</h2>
          <CommunityScannerArea v-show="camera !== 'off'">
            <video ref="video" muted playsinline aria-label="Náhled kamery" />
          </CommunityScannerArea>
          <p v-if="camera !== 'off'" class="muted text-body-sm" role="status">
            {{ camera === 'starting' ? 'Spouštím kameru…' : 'Namiř kameru na QR kód přítele.' }}
          </p>
          <p v-if="scanError || cameraError" class="danger-text text-body-sm" role="alert">{{ scanError || cameraError }}</p>
          <div class="form-actions">
            <AppButton v-if="camera === 'off'" @click="scanCamera">Skenovat kamerou</AppButton>
            <AppButton v-else variant="secondary" block @click="stop">Zastavit kameru</AppButton>
            <label class="app-upload">
              <span class="text-body-sm-semibold">Nahrát obrázek s kódem</span>
              <input type="file" accept="image/*" @change="scanImage" />
            </label>
          </div>
          <form class="stack-sm" @submit.prevent="openInvite(manualCode)">
            <AppField v-model="manualCode" label="Kód nebo odkaz pozvánky" />
            <AppButton type="submit" variant="secondary">Otevřít pozvánku</AppButton>
          </form>
        </section>
        <section class="card">
          <CommunityQrInvite
            v-if="qrSrc"
            title="Můj QR kód"
            :name="profile?.display_name || profile?.username || ''"
            :handle="`@${profile?.username ?? ''}`"
            hint="Jakmile si kamarád načte kód a otevře pozvánku, přijde ti žádost o přátelství."
            :qr-src="qrSrc"
          />
          <p v-else-if="qrError" class="danger-text text-body-sm" role="alert">QR kód se nepodařilo vytvořit.</p>
          <AppField :model-value="inviteUrl" label="Odkaz pozvánky" disabled />
          <AppButton variant="secondary" :disabled="!inviteUrl" @click="copyLink">{{ copied ? 'Zkopírováno' : 'Zkopírovat odkaz' }}</AppButton>
          <div aria-live="polite">
            <AppButton v-if="receivedCount" variant="text" to="/komunita?tab=requests">Příchozí žádosti ({{ receivedCount }})</AppButton>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.search-account {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}

.search-account__text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.app-upload {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}
</style>
