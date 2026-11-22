<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import QuickLogPanel from './QuickLogPanel.vue'
import { useSession } from '../../lib/session'
import { isIsoDate } from '../../lib/dates'

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const initialMeal = (['breakfast', 'lunch', 'dinner', 'snack'] as const).find((m) => m === route.query.cast) ?? null

function setDay(target: string) {
  void router.replace({ query: { ...route.query, den: target } })
}

function close() {
  void router.push({ path: '/denik', query: day.value === today() ? {} : { den: day.value } })
}
</script>

<template>
  <QuickLogPanel :day="day" :initial-meal="initialMeal" @update:day="setDay" @close="close" />
</template>
