<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import CommunityFriendCard from '../../components/community/CommunityFriendCard.vue'
import WorkoutFeed from '../../components/community/WorkoutFeed.vue'
import { friendCardProps } from '../../components/community/community'
import { getFriendSnapshot } from '../../lib/api/social'
import { useLoader } from '../../lib/mutation'
import { useSession } from '../../lib/session'

const route = useRoute()
const { userId } = useSession()
const id = computed(() => String(route.params.id))
const profile = useLoader(() => getFriendSnapshot(id.value))
watch([id, userId], () => {
  profile.data.value = null
  void profile.reload()
}, { immediate: true })
</script>

<template>
  <div class="community-profile stack">
    <PageHeader :title="id === userId ? 'Můj profil' : 'Profil přítele'" back="/komunita" back-label="Komunita" />
    <PageState
      :loading="profile.loading.value"
      :error="profile.error.value"
      :empty="!profile.data.value"
      loading-text="Načítám profil…"
      empty-title="Profil není dostupný"
      @retry="profile.reload"
    >
      <template v-if="profile.data.value">
        <CommunityFriendCard v-bind="friendCardProps(profile.data.value)" />
        <WorkoutFeed :key="id" :author-id="id" />
      </template>
    </PageState>
  </div>
</template>

<style scoped>
.community-profile {
  width: min(100%, 42rem);
  margin-inline: auto;
}
</style>
