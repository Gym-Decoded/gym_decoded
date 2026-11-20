<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import HomeHeader, { type LoginDayData } from '../../components/home/HomeHeader.vue'
import DayNavigator from '../../components/nutrition/DayNavigator.vue'
import DiaryCalendar from '../../components/nutrition/DiaryCalendar.vue'
import KcalHeader from '../../components/nutrition/KcalHeader.vue'
import MacroProgress from '../../components/nutrition/MacroProgress.vue'
import MacroDetails from '../../components/nutrition/MacroDetails.vue'
import MealSection from '../../components/nutrition/MealSection.vue'
import WaterCounter from '../../components/nutrition/WaterCounter.vue'
import type { DiaryDay as CalendarDay, MacroDetailGroup, MealItem } from '../../components/nutrition/types'
import PageState from '../../components/app/PageState.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useSession, recordActivity } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { addDays, formatDayMonth, isIsoDate, relativeDayLabel, startOfWeek, weekdayShort, formatLongDate } from '../../lib/dates'
import { num } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import {
  MEAL_ORDER,
  deleteEntry,
  deleteGroup,
  getDiaryCalendar,
  getDiaryDay,
  type DiaryGroupItem,
  type DiaryItem,
  type MealType,
} from '../../lib/api/diary'
import { getActivityDays } from '../../lib/api/social'

const route = useRoute()
const router = useRouter()
const { today, activity, profile } = useSession()

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const isToday = computed(() => day.value === today())
const calendarOpen = ref(false)

function goTo(target: string) {
  void router.replace({ query: { ...route.query, den: target === today() ? undefined : target } })
}

const diary = useLoader(() => getDiaryDay(day.value))
const calendar = useLoader(async () => {
  const from = startOfWeek(day.value)
  const rows = await getDiaryCalendar(from, addDays(from, 6))
  return rows.map((r) => ({ day: r.day, logged: r.has_entries }))
})
const loginWeek = useLoader(async () => {
  await recordActivity().catch(() => null)
  const from = startOfWeek(today())
  return getActivityDays(from, addDays(from, 6))
})

watch(day, () => {
  void diary.reload()
  void calendar.reload()
}, { immediate: true })
void loginWeek.reload()

const week = computed<LoginDayData[]>(() => {
  const from = startOfWeek(today())
  const active = new Set(loginWeek.data.value ?? [])
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(from, i)
    return { label: weekdayShort(d).toUpperCase(), loggedIn: active.has(d), today: d === today() }
  })
})

const calendarDays = computed<CalendarDay[]>(() =>
  (calendar.data.value ?? []).map((c) => ({
    date: c.day,
    dateLabel: formatDayMonth(c.day),
    label: weekdayShort(c.day),
    logged: c.logged,
  })),
)

const calendarModel = computed({
  get: () => day.value,
  set: (value: string) => goTo(value),
})

// Deferred deletion with undo (#12): the row disappears at once, the server call follows after 5 s.
const pendingDeletes = ref<Map<string, ReturnType<typeof setTimeout>>>(new Map())
const undoItem = ref<{ key: string; name: string } | null>(null)
const deleteError = ref<string | null>(null)
const sectionKey = ref(0)

function itemKey(item: DiaryItem) {
  return `${item.type}:${item.id}`
}

function scheduleDelete(item: DiaryItem) {
  const key = itemKey(item)
  deleteError.value = null
  const timer = setTimeout(() => void commitDelete(item), 5000)
  pendingDeletes.value.set(key, timer)
  undoItem.value = { key, name: item.name }
}

async function commitDelete(item: DiaryItem) {
  const key = itemKey(item)
  pendingDeletes.value.delete(key)
  if (undoItem.value?.key === key) undoItem.value = null
  try {
    if (item.type === 'entry') await deleteEntry(item.id)
    else await deleteGroup(item.id)
  } catch (e) {
    deleteError.value = `Položku „${item.name}“ se nepodařilo smazat: ${errorMessage(e)}`
    sectionKey.value++
  }
  await diary.reload()
  void calendar.reload()
}

function undo() {
  if (!undoItem.value) return
  const timer = pendingDeletes.value.get(undoItem.value.key)
  if (timer) clearTimeout(timer)
  pendingDeletes.value.delete(undoItem.value.key)
  undoItem.value = null
  sectionKey.value++
}

onBeforeUnmount(() => {
  // Leaving the page confirms pending deletions immediately.
  const items = allItems.value
  for (const [key, timer] of pendingDeletes.value) {
    clearTimeout(timer)
    const item = items.find((i) => itemKey(i) === key)
    if (item) void (item.type === 'entry' ? deleteEntry(item.id) : deleteGroup(item.id)).catch(() => undefined)
  }
})

const allItems = computed<DiaryItem[]>(() => MEAL_ORDER.flatMap((m) => diary.data.value?.meals[m]?.items ?? []))

function describe(item: DiaryItem): string {
  if (item.type === 'group') return `${item.entries.length} ${item.entries.length === 1 ? 'položka' : item.entries.length < 5 ? 'položky' : 'položek'}`
  const amount = `${num(item.amount)} ${item.base_unit}`
  const portion = item.portion_label ? `${item.servings !== 1 ? `${num(item.servings)} × ` : ''}${item.portion_label} · ${amount}` : amount
  return item.complete ? portion : `${portion} · neúplné údaje`
}

function mealItems(meal: MealType): MealItem[] {
  return (diary.data.value?.meals[meal]?.items ?? [])
    .filter((item) => !pendingDeletes.value.has(itemKey(item)))
    .map((item) => ({ id: itemKey(item), name: item.name, portion: describe(item), kcal: Math.round(item.energy_kcal) }))
}

function findItem(key: string | number): DiaryItem | undefined {
  return allItems.value.find((i) => itemKey(i) === String(key))
}

const groupDialog = ref<DiaryGroupItem | null>(null)
const groupDialogOpen = computed({
  get: () => groupDialog.value !== null,
  set: (v) => {
    if (!v) groupDialog.value = null
  },
})

function onEdit(meal: MealItem) {
  const item = findItem(meal.id)
  if (!item) return
  if (item.type === 'entry') void router.push(`/zapis/zaznam/${item.id}`)
  else groupDialog.value = item
}

function onDelete(meal: MealItem) {
  const item = findItem(meal.id)
  if (item) scheduleDelete(item)
}

function addFood(meal: MealType) {
  void router.push({ path: '/zapis/jidlo', query: { den: day.value, cast: meal } })
}

const totals = computed(() => diary.data.value?.totals)
const target = computed(() => diary.data.value?.target ?? null)

const detailGroups = computed<MacroDetailGroup[]>(() => {
  const t = totals.value
  if (!t) return []
  const g = target.value
  return [
    { macro: 'carb', title: 'Sacharidy', items: [{ label: 'Cukry', current: t.sugars_g, goal: g?.sugars_g ?? 0 }, { label: 'Vláknina', current: t.fiber_g, goal: g?.fiber_g ?? 0 }] },
    { macro: 'fat', title: 'Tuky', items: [{ label: 'Nasycené mastné kyseliny', current: t.saturated_fat_g, goal: g?.saturated_fat_g ?? 0 }] },
    { macro: 'protein', title: 'Další', items: [{ label: 'Sůl', current: t.salt_g, goal: g?.salt_g ?? 0 }] },
  ]
})
const detailsExpanded = ref(false)

const waterMl = computed({
  get: () => diary.data.value?.water.ml ?? 0,
  set: () => undefined,
})

function openQuickLog() {
  void router.push({ path: '/zapis', query: { den: day.value } })
}
</script>

<template>
  <div class="stack diary">
    <HomeHeader
      :title="profile?.display_name ? `Ahoj, ${profile.display_name}` : 'Deník'"
      :week="week"
      :streak-days="activity?.current_streak ?? 0"
      account-label="Nastavení účtu"
      quick-log-label="Zapsat"
      @pick-day="calendarOpen = !calendarOpen"
      @quick-log="openQuickLog"
      @open-account="router.push('/nastaveni')"
    />

    <div class="row-between">
      <DayNavigator :label="relativeDayLabel(day, today())" prev-label="Předchozí den" next-label="Další den" @prev="goTo(addDays(day, -1))" @next="goTo(addDays(day, 1))" />
      <AppButton v-if="!isToday" variant="text" @click="goTo(today())">Dnes</AppButton>
    </div>
    <p class="visually-hidden" aria-live="polite">Zobrazený den: {{ formatLongDate(day) }}</p>

    <DiaryCalendar v-if="calendarDays.length" v-model="calendarModel" label="Týden" :days="calendarDays" :expanded="calendarOpen" @open="calendarOpen = !calendarOpen" />

    <PageState :loading="diary.loading.value && !diary.data.value" :error="diary.error.value" @retry="diary.reload">
      <template v-if="diary.data.value">
        <section class="card" aria-label="Příjem energie">
          <KcalHeader :consumed="Math.round(totals?.energy_kcal ?? 0)" :goal="Math.round(target?.energy_kcal ?? 0)" remaining-label="Zbývá" consumed-label="Snědeno" goal-label="Cíl" />
          <p v-if="!target" class="notice text-body-sm">
            Pro tento den nemáš nastavený cíl. <RouterLink to="/nastaveni/cile">Nastavit cíl</RouterLink>
          </p>
          <MacroProgress macro="protein" label="Bílkoviny" :current="totals?.protein_g ?? 0" :goal="target?.protein_g ?? 0" unit="g" />
          <MacroProgress macro="carb" label="Sacharidy" :current="totals?.carbs_g ?? 0" :goal="target?.carbs_g ?? 0" unit="g" />
          <MacroProgress macro="fat" label="Tuky" :current="totals?.fat_g ?? 0" :goal="target?.fat_g ?? 0" unit="g" />
          <MacroDetails v-model:expanded="detailsExpanded" :groups="detailGroups" show-label="Zobrazit podrobnosti" hide-label="Skrýt podrobnosti" unit="g" />
          <p v-if="(totals?.incomplete_entries ?? 0) > 0" class="notice notice--warning text-body-xs">
            {{ totals?.incomplete_entries }} {{ totals?.incomplete_entries === 1 ? 'položka nemá' : 'položky nemají' }} úplné nutriční údaje;
            chybějící hodnoty se do součtů nepočítají jako nula, ale nejsou známé.
          </p>
        </section>

        <p v-if="deleteError" class="danger-text text-body-sm" role="alert">{{ deleteError }}</p>

        <div :key="sectionKey" class="grid-2">
          <MealSection
            v-for="meal in MEAL_ORDER"
            :key="meal"
            :meal="meal"
            :items="mealItems(meal)"
            add-label="Přidat jídlo"
            edit-label="Upravit"
            @add="addFood(meal)"
            @edit="onEdit"
            @delete="onDelete"
          />
        </div>

        <section class="card" aria-labelledby="water-title">
          <h2 id="water-title" class="visually-hidden">Pitný režim</h2>
          <WaterCounter v-model:amount-ml="waterMl" :goal-ml="diary.data.value.water.target_ml" title="Pitný režim" goal-reached-label="Cíl splněn" :addable="false" />
          <p class="muted text-body-xs">
            Počítají se nápoje zapsané v deníku v ml s obsahem alkoholu pod 0,5 %. Pití přidáš přes „Přidat do deníku“ na záložce Pití.
          </p>
        </section>

        <section class="card" aria-labelledby="activity-title">
          <div class="row-between">
            <h2 id="activity-title" class="text-body-md-semibold">Pohybová aktivita</h2>
            <AppButton variant="text" :to="`/zapis/aktivita?den=${day}`">+ Přidat</AppButton>
          </div>
          <p v-if="!diary.data.value.activities.length" class="muted text-body-sm">Žádná samostatná aktivita.</p>
          <ul v-else class="list-reset">
            <li v-for="a in diary.data.value.activities" :key="a.id" class="list-row">
              <RouterLink :to="`/zapis/aktivita/${a.id}`">{{ a.activity_type }}</RouterLink>
              <span class="text-body-sm">{{ a.duration_minutes }} min<template v-if="a.energy_kcal != null"> · {{ num(a.energy_kcal, 0) }} kcal (vlastní odhad)</template></span>
            </li>
          </ul>
          <p class="muted text-body-xs">Aktivita nemění denní cíl příjmu. Silové tréninky se evidují zvlášť v sekci Trénink.</p>
        </section>
      </template>
    </PageState>

    <div v-if="undoItem" class="diary__toast" role="status">
      <span class="text-body-sm">„{{ undoItem.name }}“ smazáno</span>
      <button type="button" class="link-button diary__undo" @click="undo">Vrátit zpět</button>
    </div>

    <AppDialog v-model:open="groupDialogOpen" :title="groupDialog?.name ?? ''" description="Složené jídlo">
      <ul v-if="groupDialog" class="list-reset">
        <li v-for="e in groupDialog.entries" :key="e.id" class="list-row">
          <RouterLink :to="`/zapis/zaznam/${e.id}`">{{ e.name }}</RouterLink>
          <span class="text-body-sm">{{ num(e.amount) }} {{ e.base_unit }} · {{ Math.round(e.energy_kcal) }} kcal</span>
        </li>
      </ul>
    </AppDialog>
  </div>
</template>

<style scoped>
.diary__toast {
  position: fixed;
  left: 50%;
  bottom: calc(88px + env(safe-area-inset-bottom));
  z-index: 30;
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  border-radius: var(--radius-md);
  background: var(--color-black-800);
  color: var(--color-white);
  transform: translateX(-50%);
}

.diary__undo {
  color: var(--color-primary-100);
}

@media (min-width: 1024px) {
  .diary__toast {
    bottom: var(--space-2xl);
  }
}
</style>
