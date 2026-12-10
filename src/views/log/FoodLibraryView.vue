<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import FoodLibraryNav from '../../components/logging/FoodLibraryNav.vue'
import { formatDate } from '../../lib/dates'
import { diaryRoute, useLoggingContext } from '../../lib/logging-route'
import { useSession } from '../../lib/session'
import RecipesView from './RecipesView.vue'
import SavedMealsView from './SavedMealsView.vue'

const route = useRoute()
const { today } = useSession()
const { day, meal: requestedMeal } = useLoggingContext()
const meal = ref(requestedMeal.value)
watch(requestedMeal, (value) => { meal.value = value })
const recipesActive = computed(() => route.name === 'recipes')
</script>

<template>
  <div class="food-library stack">
    <PageHeader :title="recipesActive ? 'Moje recepty' : 'Moje jídla'" :back="diaryRoute(day, today())" back-label="Deník">
      <p class="muted text-body-sm">{{ day === today() ? 'Dnes' : formatDate(day) }}</p>
    </PageHeader>
    <FoodLibraryNav :day="day" :meal="meal" :recipes-active="recipesActive" />
    <RecipesView v-if="recipesActive" />
    <SavedMealsView v-else v-model:meal="meal" />
  </div>
</template>

<style scoped>
.food-library > :deep(.page-header) {
  margin-bottom: 0;
}
</style>
