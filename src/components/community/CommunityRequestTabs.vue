<script setup lang="ts">
import { computed } from 'vue'
import CommunityTabList from './CommunityTabList.vue'
import { REQUEST_TYPE_LABELS, withCount, type CommunityRequestType } from './community'

const props = withDefaults(
  defineProps<{
    label?: string
    /** Shown as "Přijaté · 2"; `null` hides the count. */
    receivedCount?: number | null
    /** Shown as "Odeslané · 1"; `null` hides the count. */
    sentCount?: number | null
  }>(),
  { label: 'Žádosti o přátelství', receivedCount: 2, sentCount: 1 },
)

const active = defineModel<CommunityRequestType>({ default: 'received' })

const tabs = computed(() => [
  { value: 'received' as const, label: withCount(REQUEST_TYPE_LABELS.received, props.receivedCount) },
  { value: 'sent' as const, label: withCount(REQUEST_TYPE_LABELS.sent, props.sentCount) },
])
</script>

<template>
  <CommunityTabList v-model="active" :tabs="tabs" :label="label" size="sm" />
</template>
