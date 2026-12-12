<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../../components/base/AppIcon.vue'
import CommunityOverviewHeader from '../../components/community/CommunityOverviewHeader.vue'
import CommunityOverviewTabs from '../../components/community/CommunityOverviewTabs.vue'
import CommunityFriendCard from '../../components/community/CommunityFriendCard.vue'
import CommunityAchievements from '../../components/community/CommunityAchievements.vue'
import WorkoutFeed from '../../components/community/WorkoutFeed.vue'
import CommunityTabList from '../../components/community/CommunityTabList.vue'
import CommunityRequestCard from '../../components/community/CommunityRequestCard.vue'
import CommunityInviteActions from '../../components/community/CommunityInviteActions.vue'
import CommunitySentRequest from '../../components/community/CommunitySentRequest.vue'
import CoachingClients from '../../components/community/CoachingClients.vue'
import { friendCardProps, hasSharedProfileDetails, REQUEST_TYPE_LABELS, withCount, type CommunityOverviewTab, type CommunityRequestType } from '../../components/community/community'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppActionMenu from '../../components/app/AppActionMenu.vue'
import { useLoader, useTargetDialog } from '../../lib/mutation'
import { useFriendRequests } from '../../lib/friend-requests'
import { errorMessage } from '../../lib/errors'
import { onUserReset } from '../../lib/session'
import { useCoachingOverview } from '../../lib/coaching'
import {
  cancelFriendRequest,
  getFriends,
  removeFriend,
  type SharedSnapshot,
} from '../../lib/api/social'

const route = useRoute()
const router = useRouter()
const overviewPanelId = useId()
const requestsPanelId = useId()
const coaching = useCoachingOverview()
const showClients = computed(() => {
  const overview = coaching.data.value
  if (!overview) return route.query.tab === 'clients'
  return overview.enabled || overview.clients.length > 0 || overview.incoming.length > 0
})

const tab = computed<CommunityOverviewTab>({
  get: () => {
    const value = route.query.tab
    if (value === 'clients' && showClients.value) return value
    return value === 'requests' || value === 'achievements' || value === 'friends' ? value : 'feed'
  },
  set: (value) => void router.replace({ query: { ...route.query, tab: value === 'feed' ? undefined : value } }),
})
const requestType = computed<CommunityRequestType>({
  get: () => route.query.typ === 'odeslane' ? 'sent' : 'received',
  set: (value) => void router.replace({ query: { ...route.query, typ: value === 'sent' ? 'odeslane' : undefined } }),
})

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
const requestTabs = computed(() => [
  { value: 'received' as const, label: withCount(REQUEST_TYPE_LABELS.received, received.value.length || null) },
  { value: 'sent' as const, label: withCount(REQUEST_TYPE_LABELS.sent, sent.value.length || null) },
])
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
  <div class="community-overview stack">
    <CommunityOverviewHeader title="Komunita" @sharing="router.push('/komunita/sdileni')">
      {{ tab === 'clients' ? 'Spravuj trenérskou spolupráci a deníky svých klientů.' : 'Sdílej svůj pokrok s přáteli.' }}
      <template #primary>
        <AppButton v-if="tab === 'clients'" class="community-add" :to="{ name: 'coaching' }">Nastavení trenéra</AppButton>
        <AppButton v-else class="community-add" to="/komunita/pridat">
          <AppIcon name="plus-16" />
          Přidat přítele
        </AppButton>
      </template>
    </CommunityOverviewHeader>
    <CommunityOverviewTabs
      v-model="tab"
      label="Komunita"
      :panel-id="overviewPanelId"
      :request-count="received.length || null"
      :show-clients="showClients"
    />
    <p v-if="actionError" class="danger-text text-body-sm" role="alert">{{ actionError }}</p>

    <div :id="overviewPanelId" role="tabpanel" :aria-labelledby="`${overviewPanelId}-tab-${tab}`" tabindex="0">
      <WorkoutFeed v-if="tab === 'feed'" class="community-panel-content" />
      <div v-else-if="tab === 'friends'" class="community-panel-content">
        <PageState
          :loading="friends.loading.value && !friends.data.value"
          :error="friends.error.value"
          :empty="!friends.data.value?.length"
          loading-text="Načítám přátele…"
          empty-title="Zatím nemáš žádné přátele"
          empty-text="Najdi kamaráda podle jména nebo mu pošli svůj QR kód."
          @retry="friends.reload"
        >
          <ul class="community-friends list-reset grid-2">
            <li v-for="f in friends.data.value" :key="f.user_id">
              <CommunityFriendCard v-bind="friendCardProps(f)" :profile-to="{ name: 'community-profile', params: { id: f.user_id } }">
                <template #actions>
                  <button
                    type="button"
                    class="friend-more"
                    :aria-label="`Další možnosti přítele ${f.display_name || f.username}`"
                    aria-haspopup="dialog"
                    :aria-expanded="menuFor?.user_id === f.user_id"
                    @click="openMenu(f, $event)"
                  >
                    <AppIcon name="ellipsis" :width="16" />
                  </button>
                </template>
                <template v-if="!hasSharedProfileDetails(f)" #footer>Profilové statistiky nesdílí.</template>
              </CommunityFriendCard>
            </li>
          </ul>
        </PageState>
      </div>

      <div v-else-if="tab === 'requests'" class="community-requests stack">
        <CommunityInviteActions />
        <CommunityTabList v-model="requestType" :tabs="requestTabs" :panel-id="requestsPanelId" label="Typ žádostí" size="sm" />
        <div :id="requestsPanelId" role="tabpanel" :aria-labelledby="`${requestsPanelId}-tab-${requestType}`" tabindex="0">
          <div :key="requestType" class="community-panel-content">
            <PageState
              :loading="requests.loading.value && !requests.data.value"
              :error="requests.data.value ? null : requests.error.value"
              :empty="requestType === 'received' ? !received.length : !sent.length"
              loading-text="Načítám žádosti…"
              :empty-title="requestType === 'received' ? 'Žádné nové žádosti' : 'Žádné odeslané žádosti'"
              @retry="requests.reload"
            >
              <ul v-if="requestType === 'received'" class="list-reset stack-sm">
                <li v-for="r in received" :key="r.request_id">
                  <CommunityRequestCard
                    :name="r.display_name || r.username"
                    :subtitle="`@${r.username} chce být tvým přítelem`"
                    :avatar-url="r.avatar_url"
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
                    :busy="busyId === r.request_id"
                    @cancel="act(r.request_id, () => cancelFriendRequest(r.request_id))"
                  />
                </li>
              </ul>
            </PageState>
          </div>
        </div>
      </div>
      <CommunityAchievements v-else-if="tab === 'achievements'" class="community-panel-content" />
      <div v-else class="community-panel-content">
        <PageState :loading="coaching.loading.value && !coaching.data.value" :error="coaching.error.value" @retry="coaching.reload">
          <CoachingClients v-if="coaching.data.value" :overview="coaching.data.value" @refresh="coaching.reload" />
        </PageState>
      </div>
    </div>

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
.community-add.app-button {
  padding-inline: var(--space-md);
  background: var(--color-on-primary);
  color: var(--color-brand-900);
}

.community-add.app-button:hover {
  background: var(--color-brand-100);
}

.community-friends > li {
  min-width: 0;
}

.community-panel-content :deep(.page-state) {
  min-height: 144px;
  justify-content: center;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.friend-more {
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  height: 44px;
  margin-inline-end: calc(-1 * var(--space-md));
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-neutral-strong);
  cursor: pointer;
}

.friend-more:hover,
.friend-more[aria-expanded='true'] {
  background: var(--color-neutral-100);
  color: var(--color-primary-700);
}

@media (prefers-reduced-motion: no-preference) {
  .community-panel-content {
    animation: community-panel-in 180ms ease-out both;
  }
}

@keyframes community-panel-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
</style>
