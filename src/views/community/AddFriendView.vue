<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import QRCode from 'qrcode'
import CommunityAddMethodTabs from '../../components/community/CommunityAddMethodTabs.vue'
import CommunitySearchField from '../../components/community/CommunitySearchField.vue'
import CommunityQrInvite from '../../components/community/CommunityQrInvite.vue'
import CommunityInviteActions from '../../components/community/CommunityInviteActions.vue'
import type { CommunityAddMethod } from '../../components/community/community'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import UserAvatar from '../../components/app/UserAvatar.vue'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { APP_URL } from '../../lib/config'
import { searchProfiles, sendFriendRequest, respondFriendRequest, type ProfileCard } from '../../lib/api/social'

const router = useRouter()
const { profile } = useSession()
const methodPanelId = useId()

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
const qrInviteUrl = computed(() => {
  const code = profile.value?.invite_code
  if (!code) return ''
  const { href } = router.resolve({ name: 'friend-invite', params: { code }, query: { qr: '1' } })
  return new URL(href, APP_URL).href
})
const qrSrc = ref('')
const qrError = ref(false)
watch(
  qrInviteUrl,
  async (url, _, onCleanup) => {
    qrSrc.value = ''
    qrError.value = false
    if (!url) return
    let cancelled = false
    onCleanup(() => { cancelled = true })
    try {
      const image = await QRCode.toDataURL(url, { margin: 4, width: 276, errorCorrectionLevel: 'M' })
      if (!cancelled) qrSrc.value = image
    } catch {
      if (!cancelled) qrError.value = true
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  clearTimeout(timer)
  controller?.abort()
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Přidat přítele" back="/komunita" back-label="Komunita" />
    <CommunityAddMethodTabs v-model="method" label="Způsob přidání" :panel-id="methodPanelId" />

    <div :id="methodPanelId" role="tabpanel" :aria-labelledby="`${methodPanelId}-tab-${method}`" tabindex="0">
      <div v-if="method === 'search'" class="community-search-panel">
        <CommunitySearchField v-model="query" label="Hledat podle jména nebo uživatelského jména" placeholder="Jméno nebo @přezdívka" @clear="query = ''" />
        <p v-if="actionError" class="danger-text text-body-sm" role="alert">{{ actionError }}</p>
        <div v-if="query.trim().length >= 2" aria-live="polite">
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
        </div>
        <p v-else class="muted text-body-sm">Zadej alespoň 2 znaky.</p>
      </div>

      <div v-else class="community-qr-panel">
        <CommunityQrInvite
          v-if="qrSrc"
          :name="profile?.display_name || profile?.username || ''"
          :handle="`@${profile?.username ?? ''}`"
          hint="Jakmile si kamarád načte kód a otevře pozvánku, přijde ti žádost o přátelství."
          :qr-src="qrSrc"
        />
        <p v-else-if="qrError" class="danger-text text-body-sm" role="alert">QR kód se nepodařilo vytvořit.</p>
        <CommunityInviteActions />
      </div>
    </div>
  </div>
</template>

<style scoped>
.community-search-panel,
.community-qr-panel {
  display: grid;
  gap: var(--space-lg);
  padding: var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.community-qr-panel {
  max-width: 430px;
  margin-inline: auto;
}

.community-qr-panel :deep(.community-qr-invite) {
  padding: var(--space-md) 0 0;
}

.community-search-panel .list-row {
  flex-wrap: wrap;
  gap: var(--space-md);
}

.community-search-panel .list-row:last-child {
  padding-bottom: 0;
}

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
</style>
