<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '../app/AppButton.vue'
import AppDialog from '../app/AppDialog.vue'
import AppIcon from '../base/AppIcon.vue'
import CommunityScannerArea from './CommunityScannerArea.vue'
import { useCodeCamera } from '../../lib/code-camera'
import { APP_URL } from '../../lib/config'
import { useSession } from '../../lib/session'

const router = useRouter()
const { profile } = useSession()
const inviteUrl = computed(() => {
  const code = profile.value?.invite_code
  if (!code) return ''
  const { href } = router.resolve({ name: 'friend-invite', params: { code }, query: { pridat: '1' } })
  return new URL(href, APP_URL).href
})

const scannerOpen = ref(false)
const scanError = ref('')
const video = useTemplateRef('video')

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

function openScannedInvite(text: string) {
  const code = codeFrom(text)
  if (!code) {
    scanError.value = 'Načtený QR kód není platná pozvánka.'
    return false
  }
  scannerOpen.value = false
  void router.push({ name: 'friend-invite', params: { code }, query: { qr: '1' } })
  return true
}

const { state: camera, error: cameraError, start, stop } = useCodeCamera(video, 'invite', openScannedInvite)

function scanCamera() {
  scanError.value = ''
  scannerOpen.value = true
  void start()
}

const shareOpen = ref(false)
const feedback = ref('')
const shareError = ref('')
const link = useTemplateRef('link')
const canShare = typeof navigator.share === 'function'
const invitation = 'Přidej si mě do přátel v Gym Decoded.'

function openShare() {
  feedback.value = ''
  shareError.value = ''
  shareOpen.value = true
}

async function copy() {
  try {
    await navigator.clipboard.writeText(inviteUrl.value)
    feedback.value = 'Odkaz zkopírován.'
  } catch {
    link.value?.focus()
    link.value?.select()
    feedback.value = 'Odkaz je označený. Teď ho můžeš zkopírovat.'
  }
}

async function share() {
  shareError.value = ''
  try {
    await navigator.share({ title: 'Pozvánka do Gym Decoded', text: invitation, url: inviteUrl.value })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    shareError.value = 'Sdílení se nepovedlo. Můžeš vybrat síť nebo zkopírovat odkaz.'
  }
}
</script>

<template>
  <div class="stack-sm">
    <AppButton block aria-haspopup="dialog" @click="scanCamera">
      <AppIcon name="qr-code" :width="18" />
      Naskenovat QR kód
    </AppButton>
    <AppButton block variant="secondary" :disabled="!inviteUrl" aria-haspopup="dialog" @click="openShare">
      Sdílet pozvánku
    </AppButton>

    <AppDialog v-model:open="scannerOpen" title="Naskenovat QR kód" @close="stop">
      <div class="stack-sm">
        <CommunityScannerArea v-show="camera !== 'off'">
          <video ref="video" muted playsinline aria-label="Náhled kamery" />
        </CommunityScannerArea>
        <p v-if="camera !== 'off'" class="muted text-body-sm" role="status">
          {{ camera === 'starting' ? 'Spouštím kameru…' : 'Namiř kameru na QR kód přítele.' }}
        </p>
        <p v-if="cameraError || scanError" class="danger-text text-body-sm" role="alert">{{ cameraError || scanError }}</p>
        <AppButton v-if="cameraError" @click="scanCamera">Zkusit znovu</AppButton>
      </div>
    </AppDialog>

    <AppDialog
      v-model:open="shareOpen"
      title="Sdílet pozvánku"
      description="Komu pošleš odkaz, může ti po přihlášení poslat žádost o přátelství."
    >
      <div v-if="inviteUrl" class="stack-sm">
        <label class="stack-sm text-body-sm-semibold">
          Odkaz na pozvánku
          <input ref="link" class="invite-link text-body-sm" :value="inviteUrl" readonly />
        </label>
        <AppButton block @click="copy">Zkopírovat odkaz</AppButton>
        <AppButton v-if="canShare" block variant="secondary" @click="share">Sdílet přes aplikaci…</AppButton>
        <div class="invite-networks">
          <a :href="`https://wa.me/?text=${encodeURIComponent(invitation + ' ' + inviteUrl)}`" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a :href="`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}`" target="_blank" rel="noopener noreferrer">Facebook</a>
        </div>
        <p v-if="feedback" class="muted text-body-sm" role="status">{{ feedback }}</p>
        <p v-if="shareError" class="danger-text text-body-sm" role="alert">{{ shareError }}</p>
      </div>
    </AppDialog>
  </div>
</template>

<style scoped>
.invite-link {
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--color-neutral-main);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.invite-networks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-sm);
}

.invite-networks a {
  display: grid;
  min-height: 44px;
  place-items: center;
  border: 1px solid var(--color-neutral-main);
  border-radius: var(--radius-md);
  color: var(--color-primary-700);
  text-decoration: none;
}

.invite-networks a:hover {
  background: var(--color-neutral-100);
}
</style>
