<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import LoggingMenu from '../../components/logging/LoggingMenu.vue'
import type { LoggingMeal } from '../../components/logging/logging'
import { useSession } from '../../lib/session'
import { addDays, relativeDayLabel } from '../../lib/dates'

const props = withDefaults(defineProps<{ day: string; initialMeal?: LoggingMeal | null; variant?: 'page' | 'sheet' }>(), {
  initialMeal: null,
  variant: 'page',
})

const emit = defineEmits<{ 'update:day': [day: string]; close: [] }>()

const router = useRouter()
const { today } = useSession()

const meal = ref<LoggingMeal | null>(props.initialMeal)
watch(
  () => props.initialMeal,
  (value) => (meal.value = value),
)

function go(path: string, extra: Record<string, string | undefined> = {}) {
  void router.push({ path, query: { den: props.day, ...extra } })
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
      @log-food="go('/zapis/jidlo', { cast: $event })"
      @scan-barcode="go('/zapis/kod', { cast: $event ?? undefined })"
      @voice-log="go('/zapis/ai', { rezim: 'hlas', cast: $event ?? undefined })"
      @scan-food="go('/zapis/ai', { rezim: 'foto', cast: $event ?? undefined })"
      @log-weight="go('/zapis/vaha')"
      @log-exercise="go('/zapis/aktivita')"
      @create-food="go('/zapis/vlastni-potravina', { cast: meal ?? undefined })"
      @start-workout="router.push('/trenink')"
    />
  </div>
</template>

<style scoped>
.quick-log-panel--sheet {
  padding-bottom: var(--space-lg);
}
</style>
