<script setup lang="ts">
import { computed, nextTick, reactive, ref, shallowRef, watch } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppDialog from '../app/AppDialog.vue'
import AppField from '../app/AppField.vue'
import PageState from '../app/PageState.vue'
import AppIcon from '../base/AppIcon.vue'
import WorkoutPostCommentMessage from './WorkoutPostCommentMessage.vue'
import { addWorkoutPostComment, listWorkoutPostComments, type WorkoutPostComment } from '../../lib/api/workout-posts'
import { errorMessage } from '../../lib/errors'
import { plural } from '../../lib/format'
import { useAction, useLoader, useMutation } from '../../lib/mutation'

const props = defineProps<{ postId: number; workoutName: string; count: number }>()
const open = ref(false)
const draft = ref('')
const replyDraft = ref('')
const replyTarget = shallowRef<WorkoutPostComment | null>(null)
const scrollArea = ref<HTMLElement | null>(null)
const composer = ref<HTMLFormElement | null>(null)
const count = ref(props.count)
const comments = useLoader(() => listWorkoutPostComments(props.postId))
const submit = useMutation(addWorkoutPostComment, 'Komentář se nepodařilo odeslat.')
const submitting = computed(() => submit.state.value === 'pending')
const activeDraft = computed({
  get: () => replyTarget.value ? replyDraft.value : draft.value,
  set: (value: string) => {
    if (replyTarget.value) replyDraft.value = value
    else draft.value = value
  },
})
const replyName = computed(() => replyTarget.value?.display_name || replyTarget.value?.username)
let replyOpener: HTMLElement | null = null

interface ReplyThread {
  expanded: boolean
  loading: boolean
  loaded: boolean
  error: string | null
  comments: WorkoutPostComment[]
  next?: number
}

const threads = reactive(new Map<number, ReplyThread>())
const commentRows = computed(() => comments.data.value?.comments
  .map((comment) => ({ comment, thread: threads.get(comment.id) })) ?? [])

function getThread(id: number) {
  const existing = threads.get(id)
  if (existing) return existing
  const thread = reactive<ReplyThread>({ expanded: false, loaded: false, loading: false, error: null, comments: [] })
  threads.set(id, thread)
  return thread
}

watch(() => props.count, (value) => { count.value = value })
watch(open, (value) => {
  if (value) {
    threads.clear()
    void comments.reload()
  }
})

const older = useAction(async () => {
  const cursor = comments.data.value?.next
  if (cursor === undefined) return
  const page = await listWorkoutPostComments(props.postId, cursor)
  const current = comments.data.value
  if (current?.next === cursor) {
    comments.data.value = { comments: [...page.comments, ...current.comments], next: page.next }
  }
}, 'Starší komentáře se nepodařilo načíst.')

async function loadReplies(id: number, beforeId?: number) {
  const thread = getThread(id)
  if (thread.loading) return
  thread.loading = true
  thread.error = null
  try {
    const page = await listWorkoutPostComments(props.postId, beforeId, id)
    const byId = new Map([...page.comments, ...thread.comments].map((comment) => [comment.id, comment]))
    thread.comments = [...byId.values()].sort((first, second) => first.id - second.id)
    thread.next = page.next
    thread.loaded = true
  } catch (error) {
    thread.error = errorMessage(error, 'Odpovědi se nepodařilo načíst.')
  } finally {
    thread.loading = false
  }
}

function toggleReplies(id: number) {
  const thread = getThread(id)
  thread.expanded = !thread.expanded
  if (thread.expanded && !thread.loaded) void loadReplies(id)
}

function focusComposer() {
  composer.value?.querySelector('textarea')?.focus()
}

async function startReply(comment: WorkoutPostComment, event: MouseEvent) {
  if (replyTarget.value?.id !== comment.id) {
    submit.reset()
    replyDraft.value = ''
  }
  replyTarget.value = comment
  replyOpener = event.currentTarget as HTMLElement
  await nextTick()
  focusComposer()
}

async function cancelReply() {
  submit.reset()
  replyTarget.value = null
  replyDraft.value = ''
  await nextTick()
  if (replyOpener?.isConnected && replyOpener.getClientRects().length) replyOpener.focus()
  else focusComposer()
  replyOpener = null
}

async function send() {
  const target = replyTarget.value
  const body = activeDraft.value.trim()
  if (!body) return
  const saved = await submit.run(props.postId, body, target?.id)
  if (!saved) return
  count.value = saved.comment_count
  activeDraft.value = ''
  replyTarget.value = null
  replyOpener = null

  const current = comments.data.value
  const threadId = saved.comment.thread_id
  if (threadId !== null) {
    if (current) {
      comments.data.value = {
        ...current,
        comments: current.comments.map((comment) => comment.id === threadId
          ? { ...comment, reply_count: saved.thread_reply_count }
          : comment),
      }
    }
    const thread = getThread(threadId)
    thread.expanded = true
    if (!thread.comments.some((reply) => reply.id === saved.comment.id)) thread.comments.push(saved.comment)
    if (!thread.loaded) void loadReplies(threadId)
  } else if (current && !current.comments.some((comment) => comment.id === saved.comment.id)) {
    comments.data.value = { ...current, comments: [...current.comments, saved.comment] }
  }
  await nextTick()
  if (open.value) {
    const posted = scrollArea.value?.querySelector<HTMLElement>(`[data-comment-id="${saved.comment.id}"]`)
    if (posted) posted.focus()
    else focusComposer()
  }
}
</script>

<template>
  <AppButton
    variant="text"
    class="post-comments__trigger"
    aria-haspopup="dialog"
    :aria-expanded="open"
    :aria-label="`Komentáře k tréninku ${workoutName}, ${count} ${plural(count, 'komentář', 'komentáře', 'komentářů')}`"
    @click="open = true"
  >
    <AppIcon name="comment" :width="18" />
    <span>{{ count }}</span>
  </AppButton>
  <AppDialog v-model:open="open" title="Komentáře" :description="workoutName" size="md">
    <div class="stack">
      <div ref="scrollArea" class="post-comments__scroll">
        <PageState
          :loading="comments.loading.value"
          :error="comments.error.value"
          :empty="!commentRows.length"
          loading-text="Načítám komentáře…"
          empty-title="Zatím žádné komentáře"
          @retry="comments.reload"
        >
          <div v-if="comments.data.value?.next" class="post-comments__older">
            <AppButton variant="text" :busy="older.busy.value" @click="older.run()">Starší komentáře</AppButton>
            <p v-if="older.error.value" class="danger-text text-body-xs" role="alert">{{ older.error.value }}</p>
          </div>
          <ul class="list-reset post-comments__list">
            <li v-for="{ comment, thread } in commentRows" :key="comment.id">
              <WorkoutPostCommentMessage :comment="comment" :disabled="submitting" @reply="startReply(comment, $event)" />
              <template v-if="comment.reply_count">
                <AppButton
                  variant="text"
                  class="post-comments__thread-toggle"
                  :aria-expanded="thread?.expanded ?? false"
                  @click="toggleReplies(comment.id)"
                >
                  <template v-if="thread?.expanded">Skrýt odpovědi</template>
                  <template v-else>Zobrazit {{ comment.reply_count }} {{ plural(comment.reply_count, 'odpověď', 'odpovědi', 'odpovědí') }}</template>
                </AppButton>
                <div v-if="thread?.expanded" class="post-comments__thread">
                  <p v-if="thread.loading" class="muted text-body-xs" role="status">Načítám odpovědi…</p>
                  <p v-if="thread.error" class="danger-text text-body-xs" role="alert">{{ thread.error }}</p>
                  <AppButton
                    v-if="!thread.loading && (thread.next || thread.error)"
                    variant="text"
                    @click="loadReplies(comment.id, thread.next)"
                  >{{ thread.error ? 'Zkusit znovu' : 'Starší odpovědi' }}</AppButton>
                  <ul class="list-reset post-comments__list">
                    <li v-for="reply in thread.comments" :key="reply.id">
                      <WorkoutPostCommentMessage :comment="reply" :disabled="submitting" @reply="startReply(reply, $event)" />
                    </li>
                  </ul>
                </div>
              </template>
            </li>
          </ul>
        </PageState>
      </div>
      <form ref="composer" class="post-comments__form stack-sm" @submit.prevent="send">
        <div v-if="replyTarget" class="post-comments__reply-context">
          <p class="text-body-sm"><span class="muted">Odpovídáš uživateli</span> <strong>{{ replyName }}</strong></p>
          <AppButton variant="text" :disabled="submitting" @click="cancelReply">Zrušit odpověď</AppButton>
        </div>
        <AppField
          v-model="activeDraft"
          :label="replyTarget ? `Napsat odpověď uživateli ${replyName}` : 'Napsat komentář'"
          :placeholder="replyTarget ? 'Napiš odpověď…' : 'Napiš komentář…'"
          hide-label
          multiline
          :maxlength="500"
          :disabled="submitting"
          :error="submit.error.value"
        />
        <AppButton
          type="submit"
          :busy="submitting"
          :disabled="!activeDraft.trim() || comments.loading.value || !!comments.error.value"
        >{{ replyTarget ? 'Odeslat odpověď' : 'Přidat komentář' }}</AppButton>
      </form>
    </div>
  </AppDialog>
</template>

<style scoped>
.post-comments__trigger.app-button {
  gap: var(--space-sm);
  min-width: 48px;
  padding-inline: var(--space-md);
  color: var(--color-neutral-strong);
}

.post-comments__trigger:hover {
  background: var(--color-neutral-100);
  color: var(--color-primary-700);
}

.post-comments__older {
  text-align: center;
}

.post-comments__scroll {
  max-height: min(50dvh, 28rem);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 5px;
  margin: -5px;
}

.post-comments__list {
  display: grid;
  gap: var(--space-lg);
}

.post-comments__thread-toggle.app-button,
.post-comments__thread {
  margin-inline-start: var(--space-xl);
}

.post-comments__thread-toggle.app-button {
  min-height: 36px;
  padding-inline: var(--space-sm);
  font-size: 0.75rem;
}

.post-comments__thread {
  border-inline-start: 2px solid var(--color-divider);
  padding-inline-start: var(--space-md);
  padding-block: var(--space-sm);
}

.post-comments__form {
  align-items: flex-end;
  padding-top: var(--space-md);
  border-top: 1px solid var(--color-divider);
}

.post-comments__reply-context {
  align-self: stretch;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  padding-inline: var(--space-md) var(--space-sm);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
  min-width: 0;
  overflow-wrap: anywhere;
}

.post-comments__reply-context .app-button {
  color: var(--color-primary-700);
  font-size: 0.75rem;
}
</style>
