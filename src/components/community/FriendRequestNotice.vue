<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'
import UserAvatar from '../app/UserAvatar.vue'
import type { FriendRequestItem } from '../../lib/api/social'
import { errorMessage } from '../../lib/errors'
import { useFriendRequests } from '../../lib/friend-requests'
import { dismissNotification, showNotification } from '../../lib/notifications'
import { useSession } from '../../lib/session'

const props = defineProps<{ noticeId: number; request: FriendRequestItem }>()

const requests = useFriendRequests()
const { userId } = useSession()
const senderId = `notice-sender-${props.noticeId}`
const senderName = props.request.display_name.trim() || props.request.username

async function answer(accept: boolean) {
  const account = userId.value
  try {
    const answered = await requests.respond(props.request.request_id, accept)
    if (answered === undefined || userId.value !== account) return
    dismissNotification(props.noticeId)
    if (answered) {
      showNotification({ tone: 'success', title: accept ? 'Žádost o přátelství přijata' : 'Žádost o přátelství odmítnuta' })
    }
  } catch (error) {
    if (userId.value !== account) return
    showNotification({
      tone: 'danger',
      title: accept ? 'Žádost se nepodařilo přijmout' : 'Žádost se nepodařilo odmítnout',
      detail: errorMessage(error),
    })
  }
}
</script>

<template>
  <div class="friend-request-notice">
    <p class="friend-request-notice__title text-body-xs-semibold">Nová žádost o přátelství</p>
    <UserAvatar :src="request.avatar_url" :name="senderName" :size="40" />
    <div :id="senderId" class="friend-request-notice__identity">
      <p class="text-body-sm-semibold">{{ senderName }}</p>
      <p class="text-body-xs muted">@{{ request.username }}</p>
    </div>
    <div class="friend-request-notice__responses" :aria-busy="requests.responding.has(request.request_id)">
      <button
        type="button"
        class="friend-request-notice__response friend-request-notice__response--accept"
        aria-label="Přijmout žádost"
        :aria-describedby="senderId"
        :disabled="requests.responding.has(request.request_id)"
        @click="answer(true)"
      >
        <AppIcon name="check-thin" :width="22" />
      </button>
      <button
        type="button"
        class="friend-request-notice__response friend-request-notice__response--decline"
        aria-label="Odmítnout žádost"
        :aria-describedby="senderId"
        :disabled="requests.responding.has(request.request_id)"
        @click="answer(false)"
      >
        <AppIcon name="close-20" :width="22" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.friend-request-notice {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-sm) var(--space-md);
}

.friend-request-notice__title {
  grid-column: 1 / -1;
  color: var(--notice-accent);
}

.friend-request-notice__identity {
  display: grid;
  gap: var(--space-xs);
  min-width: 0;
}

.friend-request-notice__identity p {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.friend-request-notice__responses {
  display: flex;
  gap: var(--space-sm);
}

.friend-request-notice__response {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid;
  border-radius: var(--radius-md);
  cursor: pointer;
}

.friend-request-notice__response--accept {
  border-color: #cbe7d6;
  background: #e2f6eb;
  color: #087348;
}

.friend-request-notice__response--decline {
  border-color: #f0cbd0;
  background: #fbe8ea;
  color: var(--color-state-danger-strong);
}

.friend-request-notice__response:disabled {
  opacity: .55;
  cursor: wait;
}
</style>
