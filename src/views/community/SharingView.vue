<script setup lang="ts">
import { ref, watch } from 'vue'
import CommunitySharingSwitch from '../../components/community/CommunitySharingSwitch.vue'
import CommunityFriendCard from '../../components/community/CommunityFriendCard.vue'
import { friendCardProps, hasSharedProfileDetails } from '../../components/community/community'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import { updateProfile, useSession } from '../../lib/session'
import { useLoader, type MutationState } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { showNotification } from '../../lib/notifications'
import { getSharingSettings, previewMySharing, updateSharingSettings, type SharingSettingsPatch } from '../../lib/api/social'

type Key = keyof SharingSettingsPatch
const OPTIONS: { key: Key; label: string }[] = [
  { key: 'share_weight', label: 'Váha' },
  { key: 'share_energy', label: 'Denní příjem energie' },
  { key: 'share_macros', label: 'Makroživiny' },
  { key: 'share_streak', label: 'Série přihlášení' },
  { key: 'share_achievements', label: 'Medaile na profilu' },
]

const { userId, details } = useSession()
const settings = useLoader(() => getSharingSettings(userId.value!))
const preview = useLoader(previewMySharing)
void settings.reload()
void preview.reload()

const values = ref<Record<Key, boolean>>({
  share_weight: false, share_energy: false, share_macros: false, share_streak: false, share_achievements: false,
})
watch(
  () => settings.data.value,
  (s) => {
    if (s) values.value = s
  },
)

const state = ref<MutationState>('idle')
const error = ref<string | null>(null)
const requestsBusy = ref(false)
const requestsError = ref<string | null>(null)

async function setFriendRequests(allow: boolean) {
  if (requestsBusy.value) return
  requestsBusy.value = true
  requestsError.value = null
  try {
    await updateProfile({ details: { allow_friend_requests: allow } })
    showNotification({ tone: 'success', title: allow ? 'Žádosti o přátelství povoleny' : 'Nové žádosti o přátelství vypnuty' })
  } catch (e) {
    requestsError.value = errorMessage(e, 'Nastavení žádostí se nepodařilo uložit.')
  } finally {
    requestsBusy.value = false
  }
}

async function set(key: Key, value: boolean) {
  if (state.value === 'pending') return
  const previous = values.value[key]
  values.value = { ...values.value, [key]: value }
  state.value = 'pending'
  error.value = null
  try {
    await updateSharingSettings(userId.value!, { [key]: value })
    preview.data.value = null
    await preview.reload()
    state.value = 'saved'
  } catch (e) {
    values.value = { ...values.value, [key]: previous }
    state.value = 'error'
    error.value = errorMessage(e)
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Sdílení s přáteli" back="/komunita" back-label="Komunita">
      <p class="muted text-body-sm">Vybrané údaje a medaile uvidí jen potvrzení přátelé.</p>
    </PageHeader>
    <div class="community-sharing">
      <div class="stack">
        <PageState :loading="settings.loading.value" :error="settings.error.value" @retry="settings.reload">
          <section class="card community-sharing__settings" aria-labelledby="sharing-title">
            <h2 id="sharing-title" class="text-body-md-semibold">Co sdílím</h2>
            <ul class="list-reset">
              <li v-for="o in OPTIONS" :key="o.key" class="list-row">
                <span class="text-body-sm">{{ o.label }}</span>
                <CommunitySharingSwitch
                  :label="o.label"
                  :model-value="values[o.key]"
                  :disabled="state === 'pending'"
                  @update:model-value="set(o.key, $event)"
                />
              </li>
            </ul>
            <SaveStatus :state="state" :error="error" savedText="Uloženo – přátelé uvidí změnu hned" @retry="settings.reload" />
          </section>
        </PageState>
        <section class="card community-sharing__settings" aria-labelledby="friend-settings">
          <div class="row-between">
            <h2 id="friend-settings" class="text-body-md-semibold">Přijímat žádosti o přátelství</h2>
            <CommunitySharingSwitch
              :model-value="details?.allow_friend_requests ?? true"
              label="Přijímat žádosti o přátelství"
              :disabled="!details || requestsBusy"
              @update:model-value="setFriendRequests"
            />
          </div>
          <p class="muted text-body-sm">Platí i pro pozvánky přes odkaz a QR kód.</p>
          <p v-if="requestsError" class="danger-text text-body-sm" role="alert">{{ requestsError }}</p>
        </section>
      </div>
      <section class="community-sharing__preview stack-sm" aria-labelledby="preview-title">
        <h2 id="preview-title" class="text-body-md-semibold">Takhle tě vidí přátelé</h2>
        <PageState :loading="preview.loading.value && !preview.data.value" :error="preview.error.value" @retry="preview.reload">
          <CommunityFriendCard v-if="preview.data.value" v-bind="friendCardProps(preview.data.value)">
            <template v-if="!hasSharedProfileDetails(preview.data.value)" #footer>
              Přátelé zatím vidí jen základní profil.
            </template>
          </CommunityFriendCard>
        </PageState>
      </section>
    </div>
  </div>
</template>

<style scoped>
.community-sharing {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: var(--space-lg);
  align-items: start;
}

.community-sharing__settings {
  border: 1px solid var(--color-divider);
}

.community-sharing__preview {
  padding: var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-200);
  color: var(--color-primary-900);
}
</style>
