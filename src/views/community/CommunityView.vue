<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ellipsisUrl from '../../assets/icons/workout-card-ellipsis.svg'
import CommunityOverviewHeader from '../../components/community/CommunityOverviewHeader.vue'
import CommunityOverviewTabs from '../../components/community/CommunityOverviewTabs.vue'
import CommunityFriendCard from '../../components/community/CommunityFriendCard.vue'
import CommunityRequestSwitcher from '../../components/community/CommunityRequestSwitcher.vue'
import CommunityRequestCard from '../../components/community/CommunityRequestCard.vue'
import CommunitySentRequest from '../../components/community/CommunitySentRequest.vue'
import { friendCardProps, type CommunityOverviewTab, type CommunityRequestType } from '../../components/community/community'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppActionMenu from '../../components/app/AppActionMenu.vue'
import { useLoader, useTargetDialog } from '../../lib/mutation'
import { useFriendRequests } from '../../lib/friend-requests'
import { errorMessage } from '../../lib/errors'
import { onUserReset } from '../../lib/session'
import {
  cancelFriendRequest,
  getFriends,
  removeFriend,
  type SharedSnapshot,
} from '../../lib/api/social'

const route = useRoute()
const router = useRouter()

const tab = computed<CommunityOverviewTab>({
  get: () => (route.query.tab === 'requests' ? 'requests' : 'friends'),
  set: (value) => void router.replace({ query: { ...route.query, tab: value === 'friends' ? undefined : value } }),
})
const requestType = computed<CommunityRequestType>({
  get: () => route.query.typ === 'odeslane' ? 'sent' : 'received',
  set: (value) => void router.replace({ query: { ...route.query, typ: value === 'sent' ? 'odeslane' : undefined } }),
})
const switcherOpen = ref(false)

const friends = useLoader(getFriends)
const requests = useFriendRequests()
void friends.reload()
watch(requests.accepted, () => void friends.reload())

// Friends' shared values are never kept after sign-out or account switch.
const stop = onUserReset(() => {
  friends.data.value = null
})
onBeforeUnmount(stop)

watch(tab, () => {
  void friends.reload()
  void requests.reload()
})

const received = computed(() => requests.data.value?.received ?? [])
const sent = computed(() => requests.data.value?.sent ?? [])
const busyId = ref<number | null>(null)
const actionError = ref<string | null>(null)

async function act(id: number, fn: () => Promise<unknown>) {
  busyId.value = id
  actionError.value = null
  try {
    await fn()
  } catch (e) {
    actionError.value = errorMessage(e)
  } finally {
    busyId.value = null
    await Promise.all([requests.reload(), friends.reload()])
  }
}

async function answer(id: number, accept: boolean) {
  actionError.value = null
  try {
    await requests.respond(id, accept)
  } catch (e) {
    actionError.value = errorMessage(e)
  }
}

const remove = useTargetDialog(async (friend: SharedSnapshot) => {
  await removeFriend(friend.user_id)
  await Promise.all([requests.reload(), friends.reload()])
})

const menu = useTemplateRef('menu')
const menuFor = ref<SharedSnapshot | null>(null)

function openMenu(f: SharedSnapshot, event: MouseEvent) {
  menuFor.value = f
  void menu.value?.show(event.currentTarget as HTMLElement)
}
</script>

<template>
  <div class="stack">
    <CommunityOverviewHeader title="Komunita" @sharing="router.push('/komunita/sdileni')" />
    <CommunityOverviewTabs v-model="tab" label="Komunita" :request-count="received.length || null" />
    <p v-if="actionError" class="danger-text text-body-sm" role="alert">{{ actionError }}</p>

    <PageState
      v-if="tab === 'friends'"
      :loading="friends.loading.value && !friends.data.value"
      :error="friends.error.value"
      :empty="!friends.data.value?.length"
      empty-title="Zatím nemáš žádné přátele"
      empty-text="Najdi kamaráda podle jména nebo mu pošli svůj QR kód."
      @retry="friends.reload"
    >
      <template #empty><AppButton to="/komunita/pridat">Přidat přítele</AppButton></template>
      <ul class="list-reset grid-2">
        <li v-for="f in friends.data.value" :key="f.user_id" class="stack-sm">
          <CommunityFriendCard v-bind="friendCardProps(f)">
            <template #actions>
              <button
                type="button"
                class="friend-more"
                :aria-label="`Další možnosti přítele ${f.display_name || f.username}`"
                aria-haspopup="dialog"
                :aria-expanded="menuFor?.user_id === f.user_id"
                @click="openMenu(f, $event)"
              >
                <img class="theme-icon" :src="ellipsisUrl" width="14" alt="" />
              </button>
            </template>
          </CommunityFriendCard>
          <p v-if="!f.shares.weight && !f.shares.energy && !f.shares.macros && !f.shares.streak" class="muted text-body-xs">Zatím nic nesdílí.</p>
        </li>
      </ul>
    </PageState>

    <template v-else>
      <div class="community-requests-row">
        <CommunityRequestSwitcher v-model="requestType" v-model:open="switcherOpen" label="Typ žádostí" :received-count="received.length" :sent-count="sent.length" />
        <AppButton class="community-requests-row__add" to="/komunita/pridat">+ Přidat</AppButton>
      </div>
      <PageState
        :loading="requests.loading.value && !requests.data.value"
        :error="requests.data.value ? null : requests.error.value"
        :empty="requestType === 'received' ? !received.length : !sent.length"
        :empty-title="requestType === 'received' ? 'Žádné nové žádosti' : 'Žádné odeslané žádosti'"
        @retry="requests.reload"
      >
        <ul v-if="requestType === 'received'" class="list-reset stack-sm">
          <li v-for="r in received" :key="r.request_id">
            <CommunityRequestCard
              :name="r.display_name || r.username"
              :subtitle="`@${r.username} chce být tvým přítelem`"
              :avatar-url="r.avatar_url"
              accept-label="Přijmout"
              decline-label="Odmítnout"
              :busy="requests.responding.has(r.request_id)"
              @accept="answer(r.request_id, true)"
              @decline="answer(r.request_id, false)"
            />
          </li>
        </ul>
        <ul v-else class="list-reset stack-sm">
          <li v-for="r in sent" :key="r.request_id">
            <CommunitySentRequest
              :name="r.display_name || r.username"
              :handle="`@${r.username}`"
              :avatar-url="r.avatar_url"
              status="Čeká na přijetí"
              cancel-label="Zrušit žádost"
              :busy="busyId === r.request_id"
              @cancel="act(r.request_id, () => cancelFriendRequest(r.request_id))"
            />
          </li>
        </ul>
      </PageState>
    </template>

    <AppActionMenu
      ref="menu"
      :label="`Možnosti přítele ${menuFor ? menuFor.display_name || menuFor.username : ''}`"
      :title="menuFor ? menuFor.display_name || menuFor.username : ''"
      :items="[{ id: 'remove', label: 'Odebrat z přátel', danger: true }]"
      @select="menuFor && remove.show(menuFor)"
      @close="menuFor = null"
    />

    <AppDialog v-model:open="remove.open.value" title="Odebrat z přátel?" description="Přestanete si navzájem zobrazovat sdílené údaje.">
      <p v-if="remove.error.value" class="danger-text text-body-sm" role="alert">{{ remove.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="remove.busy.value" @click="remove.open.value = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remove.busy.value" @click="remove.confirm()">Odebrat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.community-requests-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
  gap: var(--space-md);
}

.community-requests-row > * {
  min-width: 0;
}

.community-requests-row__add {
  min-height: 52px;
}

.friend-more {
  display: grid;
  flex: 0 0 32px;
  place-items: center;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
}
</style>
