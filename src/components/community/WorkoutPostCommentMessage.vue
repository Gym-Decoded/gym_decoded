<script setup lang="ts">
import AppButton from '../app/AppButton.vue'
import UserAvatar from '../app/UserAvatar.vue'
import type { WorkoutPostComment } from '../../lib/api/workout-posts'
import { formatDateTime } from '../../lib/dates'
import { useSession } from '../../lib/session'

defineProps<{ comment: WorkoutPostComment; disabled: boolean }>()
defineEmits<{ reply: [event: MouseEvent] }>()
const { timeZone } = useSession()
</script>

<template>
  <div class="post-comment" :data-comment-id="comment.id" tabindex="-1">
    <UserAvatar :src="comment.avatar_url" :name="comment.display_name || comment.username" :size="comment.thread_id ? 26 : 32" />
    <div class="post-comment__message">
      <p class="text-body-sm-semibold">{{ comment.display_name || comment.username }}</p>
      <p class="post-comment__body text-body-sm"><span
        v-if="comment.parent_username && comment.parent_comment_id !== comment.thread_id"
        class="post-comment__mention"
      >{{ `@${comment.parent_username} ` }}</span>{{ comment.body }}</p>
      <div class="post-comment__actions">
        <time class="muted text-body-xs" :datetime="comment.created_at">{{ formatDateTime(comment.created_at, timeZone) }}</time>
        <AppButton
          variant="text"
          class="post-comment__reply"
          :disabled="disabled"
          @click="$emit('reply', $event)"
        >Odpovědět</AppButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.post-comment {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
  border-radius: var(--radius-md);
}

.post-comment:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 3px;
}

.post-comment__message {
  display: grid;
  gap: var(--space-xs);
  min-width: 0;
  overflow-wrap: anywhere;
}

.post-comment__body {
  white-space: pre-wrap;
}

.post-comment__mention {
  color: var(--color-primary-700);
  font-weight: 600;
}

.post-comment__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-sm);
}

.post-comment__reply.app-button {
  min-height: 34px;
  padding: 3px var(--space-sm);
  font-size: 0.75rem;
}
</style>
