<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import UserAvatar from '../../components/app/UserAvatar.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { useSession } from '../../lib/session'
import { getProfileByInviteCode, respondFriendRequest, sendFriendRequest, sendInviteFriendRequest } from '../../lib/api/social'

const route = useRoute()
const router = useRouter()
const { userId } = useSession()
const code = computed(() => String(route.params.code ?? '').toUpperCase())
const autoSend = computed(() => route.query.qr === '1' || route.query.pridat === '1')
const busy = ref(false)
const error = ref<string | null>(null)
let lookup: AbortController | undefined

const card = useLoader(async () => {
  lookup?.abort()
  const request = new AbortController()
  lookup = request
  const { signal } = request
  const inviteCode = code.value
  const sender = userId.value
  const send = autoSend.value
  if (!/^[A-Z0-9]{6,12}$/.test(inviteCode)) return null

  const profile = await getProfileByInviteCode(inviteCode, signal)
  if (!send || profile?.relationship !== 'none' || !sender || sender !== userId.value || signal.aborted) return profile
  await sendInviteFriendRequest(profile.id)
  return getProfileByInviteCode(inviteCode, signal)
})

async function loadInvite() {
  error.value = null
  const path = route.path
  const pending = card.reload()
  const request = lookup
  await pending
  if (request !== lookup || request?.signal.aborted || route.path !== path || !autoSend.value || card.error.value) return

  // Consume the automatic action so reloading the preview doesn't submit another request.
  const query = { ...route.query }
  delete query.qr
  delete query.pridat
  await router.replace({ path, query })
}

watch([code, autoSend, userId], ([next, send, viewer], [previous, , previousViewer]) => {
  if (next && (next !== previous || send || viewer !== previousViewer)) void loadInvite()
}, { immediate: true })
onBeforeUnmount(() => lookup?.abort())

async function add() {
  const c = card.data.value
  if (!c || busy.value) return
  busy.value = true
  error.value = null
  try {
    if (c.relationship === 'request_received' && c.request_id) await respondFriendRequest(c.request_id, true)
    else await sendFriendRequest(c.id)
    await loadInvite()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Pozvánka" back="/komunita" back-label="Komunita" />
    <PageState :loading="card.loading.value" :error="card.error.value" :empty="!card.loading.value && !card.error.value && !card.data.value" loading-text="Načítám pozvánku…" empty-title="Pozvánka není platná" empty-text="Zkontroluj kód nebo požádej kamaráda o nový odkaz." @retry="loadInvite">
      <section v-if="card.data.value" class="community-invite card">
        <div class="row">
          <UserAvatar :src="card.data.value.avatar_url" :name="card.data.value.display_name || card.data.value.username" :size="48" />
          <div class="community-invite__identity">
            <h2 class="text-body-lg-semibold">{{ card.data.value.display_name || card.data.value.username }}</h2>
            <p class="muted text-body-sm">@{{ card.data.value.username }}</p>
          </div>
        </div>
        <p v-if="card.data.value.relationship === 'self'" class="text-body-sm">Tohle je tvoje vlastní pozvánka.</p>
        <p v-else-if="card.data.value.relationship === 'friend'" class="success-text text-body-sm">Už jste přátelé.</p>
        <p v-else-if="card.data.value.relationship === 'request_sent'" class="success-text text-body-sm" role="status">Žádost je odeslaná, čeká na přijetí.</p>
        <AppButton v-else :busy="busy" @click="add">{{ card.data.value.relationship === 'request_received' ? 'Přijmout žádost' : 'Poslat žádost o přátelství' }}</AppButton>
        <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      </section>
    </PageState>
  </div>
</template>

<style scoped>
.community-invite {
  max-width: 430px;
  margin-inline: auto;
  gap: var(--space-lg);
  padding: var(--space-xl);
  border: 1px solid var(--color-divider);
}

.community-invite__identity {
  min-width: 0;
  overflow-wrap: anywhere;
}

.community-invite :deep(.app-button) {
  white-space: normal;
}
</style>
