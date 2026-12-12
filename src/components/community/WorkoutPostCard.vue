<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import UserAvatar from '../app/UserAvatar.vue'
import AppButton from '../app/AppButton.vue'
import AppIcon from '../base/AppIcon.vue'
import WorkoutPostComments from './WorkoutPostComments.vue'
import WorkoutReactionIcon from './WorkoutReactionIcon.vue'
import { getWorkoutPostPhoto, setWorkoutPostLike, type WorkoutPost } from '../../lib/api/workout-posts'
import { formatDateTime } from '../../lib/dates'
import { useAction } from '../../lib/mutation'
import { useSession } from '../../lib/session'
import { workoutShareMetrics } from '../../lib/workout-share'

const props = defineProps<{ post: WorkoutPost; showProfile: boolean }>()
defineEmits<{ remove: [post: WorkoutPost] }>()
const { timeZone, userId } = useSession()
const name = computed(() => props.post.display_name || props.post.username)
const metrics = computed(() => workoutShareMetrics(props.post.stats))
const photo = ref<string | null>(null)
const photoError = ref(false)
const photoFrame = useTemplateRef('photoFrame')
let observer: IntersectionObserver | undefined
const liked = ref(props.post.liked ?? false)
const likeCount = ref(props.post.like_count ?? 0)
const burst = ref(0)
let lastTap: { time: number; x: number; y: number; type: string } | null = null

watch(() => props.post, (post) => {
  liked.value = post.liked ?? false
  likeCount.value = post.like_count ?? 0
})

const reaction = useAction(async (value: boolean) => {
  const previous = { liked: liked.value, count: likeCount.value }
  liked.value = value
  likeCount.value = Math.max(0, previous.count + (value ? 1 : -1))
  try {
    const saved = await setWorkoutPostLike(props.post.id, value)
    liked.value = saved.liked
    likeCount.value = saved.like_count
  } catch (error) {
    liked.value = previous.liked
    likeCount.value = previous.count
    throw error
  }
}, 'Reakci se nepodařilo uložit.')

function react(value: boolean) {
  if (reaction.busy.value && value !== liked.value) return
  if (value) burst.value++
  if (value !== liked.value) void reaction.run(value)
}

function tap(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
  if (event.target.closest('button, a')) {
    lastTap = null
    return
  }
  const { timeStamp: time, clientX: x, clientY: y, pointerType: type } = event
  const isDouble = lastTap && lastTap.type === type
    && time - lastTap.time <= 350 && Math.hypot(x - lastTap.x, y - lastTap.y) <= 32
  lastTap = isDouble ? null : { time, x, y, type }
  if (isDouble) react(true)
}

async function loadPhoto() {
  photoError.value = false
  try {
    photo.value = await getWorkoutPostPhoto(props.post.id)
    photoError.value = !photo.value
  } catch {
    photoError.value = true
  }
}

onMounted(() => {
  if (!photoFrame.value) return
  if (!('IntersectionObserver' in window)) {
    void loadPhoto()
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    observer?.disconnect()
    void loadPhoto()
  }, { rootMargin: '200px' })
  observer.observe(photoFrame.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <article class="workout-post">
    <header class="workout-post__header">
      <div class="workout-post__author">
        <UserAvatar :src="post.avatar_url" :name="name" />
        <div class="workout-post__byline">
          <RouterLink v-if="showProfile" class="workout-post__name text-body-sm-semibold" :to="{ name: 'community-profile', params: { id: post.user_id } }">{{ name }}</RouterLink>
          <p v-else class="text-body-sm-semibold">{{ name }}</p>
          <time class="muted text-body-xs" :datetime="post.published_at">{{ formatDateTime(post.published_at, timeZone) }}</time>
        </div>
      </div>
      <AppButton
        v-if="post.user_id === userId"
        variant="text"
        :aria-label="`Smazat příspěvek ${post.workout_name}`"
        @click="$emit('remove', post)"
      ><AppIcon name="ellipsis" :width="18" /></AppButton>
    </header>
    <div class="workout-post__content" @pointerup="tap" @pointercancel="lastTap = null">
      <div class="workout-post__body stack-sm">
        <h3 class="text-body-lg-semibold">{{ post.workout_name }}</h3>
        <p v-if="post.caption" class="workout-post__caption text-body-sm">{{ post.caption }}</p>
        <dl class="workout-post__metrics">
          <div v-for="metric in metrics" :key="metric.label">
            <dt class="muted text-body-xs">{{ metric.label }}</dt>
            <dd class="text-body-md-semibold">{{ metric.value }}</dd>
          </div>
        </dl>
      </div>
      <div v-if="post.has_photo" ref="photoFrame" class="workout-post__photo">
        <img v-if="photo && !photoError" :src="photo" :alt="`Fotka z tréninku ${post.workout_name}`" decoding="async" draggable="false" @error="photoError = true" />
        <AppButton v-else-if="photoError" variant="text" @click="loadPhoto">Načíst fotku znovu</AppButton>
      </div>
      <div v-if="burst" :key="burst" class="workout-post__burst" aria-hidden="true" @animationend.self="burst = 0">
        <span class="workout-post__burst-rays"></span>
        <WorkoutReactionIcon class="workout-post__burst-icon" filled />
      </div>
    </div>
    <footer class="workout-post__footer">
      <AppButton
        variant="text"
        class="workout-post__like"
        :aria-label="`To se mi líbí, počet reakcí ${likeCount}`"
        :aria-pressed="liked"
        :aria-disabled="reaction.busy.value || undefined"
        @click="react(!liked)"
      >
        <WorkoutReactionIcon class="workout-post__like-icon" :filled="liked" />
        <span>{{ likeCount }}</span>
      </AppButton>
      <WorkoutPostComments :post-id="post.id" :workout-name="post.workout_name" :count="post.comment_count ?? 0" />
    </footer>
    <p v-if="reaction.error.value" class="workout-post__error danger-text text-body-xs" role="alert">{{ reaction.error.value }}</p>
  </article>
</template>

<style scoped>
.workout-post {
  overflow: hidden;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.workout-post__header,
.workout-post__author {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.workout-post__header {
  justify-content: space-between;
  padding: var(--space-lg) var(--space-lg) 0;
}

.workout-post__name {
  color: inherit;
  overflow-wrap: anywhere;
}

.workout-post__byline {
  display: grid;
  gap: var(--space-xs);
  min-width: 0;
}

.workout-post__body {
  padding: var(--space-md) var(--space-lg) var(--space-lg);
  overflow-wrap: anywhere;
}

.workout-post__content {
  position: relative;
  touch-action: manipulation;
}

.workout-post__caption {
  white-space: pre-wrap;
}

.workout-post__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr));
  gap: var(--space-md);
  margin: var(--space-sm) 0 0;
  padding: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.workout-post__metrics dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.workout-post__metrics:has(> :nth-child(3):last-child) {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.workout-post__photo {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  background: var(--color-neutral-200);
}

.workout-post__photo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.workout-post__footer {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-sm) var(--space-lg);
  border-top: 1px solid var(--color-divider);
}

.workout-post__like.app-button {
  gap: var(--space-sm);
  min-width: 48px;
  padding-inline: var(--space-md);
  color: var(--color-neutral-strong);
}

.workout-post__like:hover {
  background: var(--color-neutral-100);
}

.workout-post__like[aria-pressed='true'] .workout-post__like-icon {
  color: var(--color-state-danger-strong);
}

.workout-post__like-icon {
  flex-shrink: 0;
}

.workout-post__error {
  margin: 0 var(--space-lg) var(--space-md);
}

.workout-post__burst {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: clip;
  pointer-events: none;
  animation: workout-burst-fade 770ms both;
}

.workout-post__burst-icon,
.workout-post__burst-rays {
  grid-area: 1 / 1;
}

.workout-post__burst-icon {
  width: clamp(62px, 17vw, 94px);
  height: auto;
  color: var(--color-state-danger);
  filter: drop-shadow(0 6px 12px rgb(22 46 86 / 42%));
  animation: workout-burst-pop 770ms cubic-bezier(.2, .75, .3, 1) both;
}

.workout-post__burst-rays {
  width: 140px;
  aspect-ratio: 1;
  background:
    radial-gradient(circle at 50% 4%, #fff 0 3px, transparent 4px),
    radial-gradient(circle at 90% 27%, #ffcd67 0 4px, transparent 5px),
    radial-gradient(circle at 96% 62%, #fff 0 3px, transparent 4px),
    radial-gradient(circle at 68% 89%, #ffb33e 0 3px, transparent 4px),
    radial-gradient(circle at 31% 92%, #fff 0 3px, transparent 4px),
    radial-gradient(circle at 6% 65%, #ffcd67 0 4px, transparent 5px),
    radial-gradient(circle at 12% 25%, #fff 0 3px, transparent 4px),
    radial-gradient(circle at 31% 12%, #ffb33e 0 2px, transparent 3px);
  filter: drop-shadow(0 2px 4px rgb(22 46 86 / 42%));
  animation: workout-burst-spread 700ms ease-out both;
}

@keyframes workout-burst-fade {
  0%, 62% { opacity: 1; }
  100% { opacity: 0; }
}

@keyframes workout-burst-pop {
  0% { transform: translateY(14px) scale(.3) rotate(-24deg); }
  32% { transform: translateY(-8px) scale(1.16) rotate(9deg); }
  56% { transform: scale(1) rotate(-4deg); }
  100% { transform: translateY(-16px) scale(.9); }
}

@keyframes workout-burst-spread {
  from { opacity: 0; transform: scale(.35) rotate(-12deg); }
  25% { opacity: 1; }
  to { opacity: 0; transform: scale(1.28) rotate(8deg); }
}

@media (prefers-reduced-motion: reduce) {
  .workout-post__burst { animation-duration: 320ms; }
  .workout-post__burst-icon { animation: none; }
  .workout-post__burst-rays { display: none; }
}
</style>
