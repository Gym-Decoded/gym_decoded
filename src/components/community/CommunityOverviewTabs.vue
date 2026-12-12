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
    showClients?: boolean
  }>(),
  { label: 'Community' },
)

const active = defineModel<CommunityOverviewTab>({ default: 'friends' })

const tabs = computed(() => [
  { value: 'feed' as const, label: 'Feed' },
  { value: 'friends' as const, label: 'Přátelé' },
  { value: 'requests' as const, label: withCount('Žádosti', props.requestCount) },
  { value: 'achievements' as const, label: 'Medaile' },
  ...(props.showClients ? [{ value: 'clients' as const, label: 'Klienti', icon: 'dumbbell' as const }] : []),
])
</script>

<template>
  <CommunityTabList v-model="active" class="community-overview-tabs" :tabs="tabs" :label="label" :panel-id="panelId" size="sm" />
</template>

<style scoped>
.community-overview-tabs :deep(.community-search-tab) {
  padding-inline: var(--space-sm);
}

.community-overview-tabs :deep(.community-search-tab[data-tab='clients']) {
  color: var(--color-nutrient-fats);
}

@media (max-width: 420px) {
  .community-overview-tabs {
    gap: 2px;
    padding-inline: var(--space-xs);
    overflow-x: auto;
  }

  .community-overview-tabs :deep(.community-search-tab) {
    min-width: max-content;
    padding-inline: var(--space-xs);
    font-size: 0.75rem;
  }

  .community-overview-tabs :deep([data-tab='clients'] .app-icon) {
    display: none;
  }
}
</style>
