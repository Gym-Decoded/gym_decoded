<script setup lang="ts">
import { ref, watch } from 'vue'
import CommunitySharingSwitch from '../../components/community/CommunitySharingSwitch.vue'
import CommunityFriendCard from '../../components/community/CommunityFriendCard.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import { useSession } from '../../lib/session'
import { useLoader, type MutationState } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { showNotification } from '../../lib/notifications'
import { updateProfileDetails } from '../../lib/api/settings'
import { getSharingSettings, previewMySharing, updateSharingSettings } from '../../lib/api/social'

type Key = 'share_weight' | 'share_energy' | 'share_macros' | 'share_streak'
const OPTIONS: { key: Key; label: string }[] = [
  { key: 'share_weight', label: 'Váha' },
  { key: 'share_energy', label: 'Denní příjem energie' },
  { key: 'share_macros', label: 'Makroživiny' },
  { key: 'share_streak', label: 'Série přihlášení' },
]

const { userId, details } = useSession()
const settings = useLoader(() => getSharingSettings(userId.value!))
const preview = useLoader(previewMySharing)
void settings.reload()
void preview.reload()

const values = ref<Record<Key, boolean>>({ share_weight: false, share_energy: false, share_macros: false, share_streak: false })
watch(
  () => settings.data.value,
  (s) => {
    if (s) values.value = { share_weight: s.share_weight, share_energy: s.share_energy, share_macros: s.share_macros, share_streak: s.share_streak }
  },
)

const state = ref<MutationState>('idle')
const error = ref<string | null>(null)
const requestsBusy = ref(false)
const requestsError = ref<string | null>(null)

async function setFriendRequests(allow: boolean) {
  const id = userId.value
  if (!id || requestsBusy.value) return
  requestsBusy.value = true
  requestsError.value = null
  try {
    const saved = await updateProfileDetails(id, { allow_friend_requests: allow })
    if (userId.value !== id || details.value?.user_id !== id) return
    details.value.allow_friend_requests = saved.allow_friend_requests
    showNotification({ tone: 'success', title: allow ? 'Žádosti o přátelství povoleny' : 'Nové žádosti o přátelství vypnuty' })
  } catch (e) {
    requestsError.value = errorMessage(e, 'Nastavení žádostí se nepodařilo uložit.')
  } finally {
    requestsBusy.value = false
  }
}

async function set(key: Key, value: boolean) {
  const previous = values.value[key]
  values.value = { ...values.value, [key]: value }
  state.value = 'pending'
  error.value = null
  try {
    await updateSharingSettings(userId.value!, { [key]: value })
    state.value = 'saved'
    await preview.reload()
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
      <p class="muted text-body-sm">Vybrané statistiky uvidí jen potvrzení přátelé.</p>
    </PageHeader>
    <section class="card" aria-labelledby="preview-title">
      <h2 id="preview-title" class="text-body-md-semibold">Takhle tě vidí přátelé</h2>
      <PageState :loading="preview.loading.value && !preview.data.value" :error="preview.error.value" @retry="preview.reload">
        <CommunityFriendCard
          v-if="preview.data.value"
          :name="preview.data.value.display_name || preview.data.value.username"
          :handle="`@${preview.data.value.username}`"
          :initials="(preview.data.value.display_name || preview.data.value.username).slice(0, 2).toUpperCase()"
          :avatar-url="preview.data.value.avatar_url"
          :streak-days="preview.data.value.streak ? preview.data.value.streak.current : null"
          :weight-kg="preview.data.value.weight?.weight_kg ?? null"
          :energy-kcal="preview.data.value.energy ? Number(preview.data.value.energy.energy_kcal) : null"
          :protein-g="preview.data.value.macros ? Number(preview.data.value.macros.protein_g) : null"
          :carbs-g="preview.data.value.macros ? Number(preview.data.value.macros.carbs_g) : null"
          :fat-g="preview.data.value.macros ? Number(preview.data.value.macros.fat_g) : null"
        />
        <p v-if="preview.data.value && !Object.values(preview.data.value.shares).some(Boolean)" class="muted text-body-sm">Přátelé uvidí tvůj profil. Sdílení dalších údajů je vypnuté.</p>
      </PageState>
    </section>
    <PageState :loading="settings.loading.value" :error="settings.error.value" @retry="settings.reload">
      <section class="card" aria-labelledby="sharing-title">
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
    <section class="card" aria-labelledby="friend-settings">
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
</template>
