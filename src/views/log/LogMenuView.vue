<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LoggingMenu from '../../components/logging/LoggingMenu.vue'
import type { LoggingMeal } from '../../components/logging/logging'
import { useSession } from '../../lib/session'
import { addDays, isIsoDate, relativeDayLabel } from '../../lib/dates'

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const initialMeal = (['breakfast', 'lunch', 'dinner', 'snack'] as const).find((m) => m === route.query.cast) ?? null
const meal = ref<LoggingMeal | null>(initialMeal)

function setDay(target: string) {
  void router.replace({ query: { ...route.query, den: target } })
}

function go(path: string, extra: Record<string, string | undefined> = {}) {
  void router.push({ path, query: { den: day.value, ...extra } })
}

function close() {
  void router.push({ path: '/denik', query: day.value === today() ? {} : { den: day.value } })
}
</script>

<template>
  <div class="stack">
    <LoggingMenu
      v-model:meal="meal"
      title="Rychlý zápis"
      :day-label="relativeDayLabel(day, today())"
      @close="close"
      @prev-day="setDay(addDays(day, -1))"
      @next-day="setDay(addDays(day, 1))"
      @today="setDay(today())"
      @log-food="go('/zapis/jidlo', { cast: $event })"
      @scan-barcode="go('/zapis/kod', { cast: $event ?? undefined })"
      @voice-log="go('/zapis/ai', { rezim: 'hlas', cast: $event ?? undefined })"
      @scan-food="go('/zapis/ai', { rezim: 'foto', cast: $event ?? undefined })"
      @log-water="go('/zapis/jidlo', { cast: meal ?? 'snack', typ: 'piti', q: 'voda' })"
      @log-weight="go('/zapis/vaha')"
      @log-exercise="go('/zapis/aktivita')"
    />
    <section class="card">
      <h2 class="text-body-md-semibold">Další možnosti</h2>
      <ul class="list-reset">
        <li class="list-row"><RouterLink :to="{ path: '/zapis/vlastni-potravina', query: { den: day } }">Vytvořit vlastní potravinu</RouterLink></li>
        <li class="list-row"><RouterLink :to="{ path: '/zapis/jidlo', query: { den: day, cast: meal ?? 'snack', typ: 'piti' } }">Zapsat pití</RouterLink></li>
        <li class="list-row"><RouterLink to="/trenink">Spustit silový trénink</RouterLink></li>
      </ul>
    </section>
  </div>
</template>
