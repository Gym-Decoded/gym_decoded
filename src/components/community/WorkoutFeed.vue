<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppDialog from '../app/AppDialog.vue'
import PageState from '../app/PageState.vue'
import WorkoutPostCard from './WorkoutPostCard.vue'
import { deleteWorkoutPost, listWorkoutPosts, type WorkoutPost } from '../../lib/api/workout-posts'
import { useAction, useLoader, useTargetDialog } from '../../lib/mutation'
import { useSession } from '../../lib/session'

const props = defineProps<{ authorId?: string }>()
const { userId } = useSession()
const headingId = useId()
const feed = useLoader(() => listWorkoutPosts(props.authorId))
watch([() => props.authorId, userId], () => {
  feed.data.value = null
  void feed.reload()
}, { immediate: true })

const emptyTitle = computed(() => {
  if (!props.authorId) return 'Zatím tu nejsou žádné příspěvky'
  return props.authorId === userId.value ? 'Zatím jsi nesdílel/a žádný trénink' : 'Zatím žádné sdílené tréninky'
})
const emptyText = computed(() => {
  if (props.authorId && props.authorId !== userId.value) return undefined
  return 'Po dokončení tréninku můžeš zveřejnit výsledek pro přátele.'
})

const more = useAction(async () => {
  const first = feed.data.value
  if (!first?.next) return
  const next = await listWorkoutPosts(props.authorId, first.next)
  if (first === feed.data.value) feed.data.value = { posts: [...first.posts, ...next.posts], next: next.next }
}, 'Další tréninky se nepodařilo načíst.')

const remove = useTargetDialog(async (post: WorkoutPost) => {
  await deleteWorkoutPost(post.id)
  await feed.reload()
}, 'Příspěvek se nepodařilo smazat.')
</script>

<template>
  <section class="workout-feed stack" :class="{ 'workout-feed--profile': authorId }" :aria-labelledby="headingId">
    <header class="row-between workout-feed__header">
      <h2 :id="headingId" class="text-body-lg-semibold">{{ authorId ? 'Sdílené tréninky' : 'Tréninky v komunitě' }}</h2>
      <AppButton
        v-if="!authorId && userId"
        variant="text"
        :to="{ name: 'community-profile', params: { id: userId } }"
      >Můj profil</AppButton>
    </header>
    <PageState
      :loading="feed.loading.value && !feed.data.value"
      :error="feed.error.value"
      :empty="!feed.data.value?.posts.length"
      loading-text="Načítám tréninky…"
      :empty-title="emptyTitle"
      :empty-text="emptyText"
      @retry="feed.reload"
    >
      <ul class="list-reset workout-feed__posts">
        <li v-for="post in feed.data.value?.posts" :key="post.id">
          <WorkoutPostCard :post="post" :show-profile="!authorId" @remove="remove.show" />
        </li>
      </ul>
      <p v-if="more.error.value" class="danger-text text-body-sm" role="alert">{{ more.error.value }}</p>
      <AppButton v-if="feed.data.value?.next" variant="secondary" :busy="more.busy.value" @click="more.run()">Načíst další</AppButton>
    </PageState>

    <AppDialog v-model:open="remove.open.value" title="Smazat příspěvek?" description="Příspěvek zmizí z profilu i z feedu. Trénink zůstane v historii.">
      <p v-if="remove.error.value" class="danger-text text-body-sm" role="alert">{{ remove.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="remove.busy.value" @click="remove.open.value = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remove.busy.value" @click="remove.confirm()">Smazat příspěvek</AppButton>
      </template>
    </AppDialog>
  </section>
</template>

<style scoped>
.workout-feed {
  width: min(100%, 42rem);
  margin-inline: auto;
}

.workout-feed__posts {
  display: grid;
  align-items: start;
  gap: var(--space-lg);
}

.workout-feed__posts > li {
  min-width: 0;
}

@media (width >= 1024px) {
  .workout-feed:not(.workout-feed--profile) {
    width: 100%;
  }

  .workout-feed:not(.workout-feed--profile) .workout-feed__posts {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
  }
}

.workout-feed__header {
  gap: var(--space-sm);
  min-height: 44px;
}
</style>
