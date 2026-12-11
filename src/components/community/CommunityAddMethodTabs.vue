<script setup lang="ts">
import CommunityTabList from './CommunityTabList.vue'
import type { CommunityAddMethod } from './community'

const TABS = [
  { value: 'search', label: 'Vyhledat' },
  { value: 'qr', label: 'QR kód' },
] as const satisfies readonly { value: CommunityAddMethod; label: string }[]

withDefaults(defineProps<{ label?: string; panelId?: string }>(), { label: 'Způsob přidání přítele' })

const active = defineModel<CommunityAddMethod>({ default: 'search' })
</script>

<template>
  <CommunityTabList v-model="active" :tabs="TABS" :label="label" :panel-id="panelId" size="md" />
</template>
