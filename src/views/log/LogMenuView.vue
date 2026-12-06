<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import QuickLogPanel from './QuickLogPanel.vue'
import { useSession } from '../../lib/session'
import { diaryRoute, useLoggingContext } from '../../lib/logging-route'

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const { day, meal } = useLoggingContext()
const initialMeal = meal.value

function setDay(target: string) {
  void router.replace({ query: { ...route.query, den: target } })
}

function close() {
  void router.push(diaryRoute(day.value, today()))
}
</script>

<template>
  <QuickLogPanel :day="day" :initial-meal="initialMeal" @update:day="setDay" @close="close" />
</template>
