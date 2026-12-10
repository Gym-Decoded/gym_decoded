<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import LoggingMenu from '../../components/logging/LoggingMenu.vue'
import type { MealType } from '../../lib/nutrition'
import { logRoute } from '../../lib/logging-route'
import { useSession } from '../../lib/session'
import { addDays, relativeDayLabel } from '../../lib/dates'

const props = withDefaults(defineProps<{ day: string; initialMeal?: MealType | null; variant?: 'page' | 'sheet' }>(), {
  initialMeal: null,
  variant: 'page',
})

const emit = defineEmits<{ 'update:day': [day: string]; close: [] }>()

const router = useRouter()
const { today } = useSession()

const meal = ref<MealType | null>(props.initialMeal)
watch(
  () => props.initialMeal,
  (value) => (meal.value = value),
)

function go(path: string, extra: Record<string, string | undefined> = {}) {
  void router.push(logRoute(path, props.day, meal.value, extra))
}
</script>

<template>
  <div class="quick-log-panel" :class="`quick-log-panel--${variant}`">
    <LoggingMenu
      v-model:meal="meal"
      title="Rychlý zápis"
      :day-label="relativeDayLabel(day, today())"
      @close="emit('close')"
      @prev-day="emit('update:day', addDays(day, -1))"
      @next-day="emit('update:day', addDays(day, 1))"
      @today="emit('update:day', today())"
      @log-food="go('/zapis/jidlo')"
      @open-saved-meals="go('/zapis/moje-jidla')"
      @log-calories="go('/zapis/kalorie')"
      @scan-barcode="go('/zapis/kod')"
      @voice-log="go('/zapis/ai', { rezim: 'hlas' })"
      @scan-food="go('/zapis/ai', { rezim: 'foto' })"
      @log-weight="go('/zapis/vaha')"
      @start-workout="router.push('/trenink')"
    />
  </div>
</template>

<style scoped>
.quick-log-panel--sheet {
  padding-bottom: var(--space-lg);
}
</style>
