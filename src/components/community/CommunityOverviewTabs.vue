<script setup lang="ts">
import { computed } from 'vue'
import CommunityTabList from './CommunityTabList.vue'
import { withCount, type CommunityOverviewTab } from './community'

const props = withDefaults(
  defineProps<{
    label?: string
    panelId?: string
    /** Pending requests shown as "Žádosti · 2"; `null` hides the count. */
    requestCount: number | null
  }>(),
  { label: 'Community' },
)

const active = defineModel<CommunityOverviewTab>({ default: 'friends' })

const tabs = computed(() => [
  { value: 'friends' as const, label: 'Přátelé' },
  { value: 'requests' as const, label: withCount('Žádosti', props.requestCount) },
  { value: 'achievements' as const, label: 'Medaile' },
])
</script>

<template>
  <CommunityTabList v-model="active" class="community-overview-tabs" :tabs="tabs" :label="label" :panel-id="panelId" size="sm" />
</template>

<style scoped>
.community-overview-tabs :deep(.community-search-tab) {
  padding-inline: var(--space-sm);
}
</style>
