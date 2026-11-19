<script setup lang="ts">
import { computed } from 'vue'
import CommunityTabList from './CommunityTabList.vue'
import { withCount, type CommunityOverviewTab } from './community'

const props = withDefaults(
  defineProps<{
    label?: string
    /** Pending requests shown as "Žádosti · 2"; `null` hides the count. */
    requestCount?: number | null
  }>(),
  { label: 'Community', requestCount: 2 },
)

const active = defineModel<CommunityOverviewTab>({ default: 'friends' })

const tabs = computed(() => [
  { value: 'friends' as const, label: 'Přátelé' },
  { value: 'requests' as const, label: withCount('Žádosti', props.requestCount) },
])
</script>

<template>
  <CommunityTabList v-model="active" :tabs="tabs" :label="label" size="sm" />
</template>
