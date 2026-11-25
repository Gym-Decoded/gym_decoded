<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ellipsisUrl from '../../assets/icons/workout-card-ellipsis.svg'
import ShopTextLink from '../../components/shop/ShopTextLink.vue'
import CommunityOverviewHeader from '../../components/community/CommunityOverviewHeader.vue'
import CommunityOverviewTabs from '../../components/community/CommunityOverviewTabs.vue'
import CommunityFriendCard from '../../components/community/CommunityFriendCard.vue'
import CommunityRequestSwitcher from '../../components/community/CommunityRequestSwitcher.vue'
import CommunityRequestCard from '../../components/community/CommunityRequestCard.vue'
import CommunitySentRequest from '../../components/community/CommunitySentRequest.vue'
import type { CommunityOverviewTab, CommunityRequestType } from '../../components/community/community'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useLoader } from '../../lib/mutation'
import { useFriendRequests } from '../../lib/friend-requests'
import { errorMessage } from '../../lib/errors'
import { anchoredPopupStyle } from '../../lib/popup'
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

const initials = (name: string, username: string) =>
  (name || username)
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

const removing = ref<SharedSnapshot | null>(null)
const removeOpen = computed({ get: () => removing.value !== null, set: (v) => { if (!v) removing.value = null } })
async function confirmRemove() {
  const friend = removing.value
  if (!friend) return
  removing.value = null
  await act(-1, () => removeFriend(friend.user_id))
}

// Ellipsis menu per friend ------------------------------------------------------
const menuFor = ref<SharedSnapshot | null>(null)
const menu = useTemplateRef<HTMLDialogElement>('menu')
const menuPopup = ref<Record<string, string>>({})

async function openMenu(f: SharedSnapshot, event: MouseEvent) {
  const trigger = event.currentTarget as HTMLElement
  menuFor.value = f
  await nextTick()
  menu.value?.showModal()
  const dialog = menu.value?.getBoundingClientRect()
  if (dialog) menuPopup.value = anchoredPopupStyle(trigger.getBoundingClientRect(), dialog)
}

function closeMenu(event?: MouseEvent) {
  if (event && event.target !== menu.value) return
  menu.value?.close()
  menuFor.value = null
  menuPopup.value = {}
}

function menuRemove() {
  const f = menuFor.value
  closeMenu()
  if (f) removing.value = f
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
          <CommunityFriendCard
            :name="f.display_name || f.username"
            :handle="`@${f.username}`"
            :initials="initials(f.display_name, f.username)"
            :avatar-url="f.avatar_url"
            :streak-days="f.streak ? f.streak.current : null"
            :weight-kg="f.weight?.weight_kg ?? null"
            :energy-kcal="f.energy ? Number(f.energy.energy_kcal) : null"
            :protein-g="f.macros ? Number(f.macros.protein_g) : null"
            :carbs-g="f.macros ? Number(f.macros.carbs_g) : null"
            :fat-g="f.macros ? Number(f.macros.fat_g) : null"
          >
            <template #actions>
              <button
                type="button"
                class="friend-more"
                :aria-label="`Další možnosti přítele ${f.display_name || f.username}`"
                aria-haspopup="dialog"
                :aria-expanded="menuFor?.user_id === f.user_id"
                @click="openMenu(f, $event)"
              >
                <img :src="ellipsisUrl" width="14" alt="" />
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
              :initials="initials(r.display_name, r.username)"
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

    <dialog
      ref="menu"
      :aria-label="`Možnosti přítele ${menuFor ? menuFor.display_name || menuFor.username : ''}`"
      class="friend-menu"
      :style="menuPopup"
      @cancel.prevent="closeMenu()"
      @click="closeMenu"
    >
      <section v-if="menuFor" class="friend-menu__body" @keydown.esc.prevent.stop="closeMenu()">
        <h2 class="text-body-md-semibold">{{ menuFor.display_name || menuFor.username }}</h2>
        <button type="button" class="friend-menu__remove text-body-md-semibold" @click="menuRemove">Odebrat z přátel</button>
        <ShopTextLink label="Zavřít" touch-target @click="closeMenu()" />
      </section>
    </dialog>

    <AppDialog v-model:open="removeOpen" title="Odebrat z přátel?" description="Přestanete si navzájem zobrazovat sdílené údaje.">
      <template #actions>
        <AppButton variant="secondary" @click="removing = null">Zrušit</AppButton>
        <AppButton variant="danger" @click="confirmRemove">Odebrat</AppButton>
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

.friend-more:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.friend-menu {
  width: min(310px, calc(100% - 32px));
  max-width: none;
  padding: 0;
  overflow: visible;
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
}

.friend-menu::backdrop {
  background: rgb(0 0 0 / 12%);
}

.friend-menu__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-xl);
  border: 1px solid var(--color-neutral-200);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  box-shadow: 0 8px 12px rgb(20 36 59 / 16%);
}

.friend-menu__remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: var(--color-state-danger-strong);
  color: var(--color-white);
  cursor: pointer;
}

.friend-menu__remove:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
