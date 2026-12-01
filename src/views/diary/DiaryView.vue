<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import HomeHeader, { type LoginDayData } from '../../components/home/HomeHeader.vue'
import DayNavigator from '../../components/nutrition/DayNavigator.vue'
import DiaryMonthCalendar from '../../components/nutrition/DiaryMonthCalendar.vue'
import KcalHeader from '../../components/nutrition/KcalHeader.vue'
import MacroProgress from '../../components/nutrition/MacroProgress.vue'
import MacroDetails from '../../components/nutrition/MacroDetails.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import MealSection from '../../components/nutrition/MealSection.vue'
import WaterCounter from '../../components/nutrition/WaterCounter.vue'
import ActivitySection, { type ActivityItem } from '../../components/nutrition/ActivitySection.vue'
import type { Macro, MacroDetailGroup, MealItem } from '../../components/nutrition/types'
import LoggingSheet from '../../components/logging/LoggingSheet.vue'
import QuickLogPanel from '../log/QuickLogPanel.vue'
import PageState from '../../components/app/PageState.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useSession, recordActivity } from '../../lib/session'
import { useLoader, useMutation } from '../../lib/mutation'
import { dismissNotification, showNotification } from '../../lib/notifications'
import { addDays, endOfMonth, isIsoDate, relativeDayLabel, startOfMonth, startOfWeek, weekdayShort, formatLongDate } from '../../lib/dates'
import { duration, num, nutrientAmount } from '../../lib/format'
import { errorMessage } from '../../lib/errors'
import { readUserItem, writeUserItem } from '../../lib/storage'
import {
  MEAL_ORDER,
  deleteEntry,
  deleteGroup,
  getDiaryCalendar,
  getDiaryDay,
  getFoodImages,
  getNutrients,
  logWater,
  type DiaryGroupItem,
  type DiaryItem,
  type LogWaterInput,
  type MealType,
} from '../../lib/api/diary'
import { getActivityDays } from '../../lib/api/social'
import { getDaySessions } from '../../lib/api/workouts'

const route = useRoute()
const router = useRouter()
const { today, timeZone, activity, profile, userId } = useSession()
let diaryActive = true

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const isToday = computed(() => day.value === today())
const calendarOpen = ref(false)
const calendarMonth = ref(day.value)

function goTo(target: string) {
  void router.replace({ query: { ...route.query, den: target === today() ? undefined : target } })
}

type DiaryDeletion = Pick<DiaryItem, 'id' | 'type'>
const deletionStorageUser = userId.value ?? undefined
const deletionStorageKey = 'diary-deletes'

function readPendingDeletes() {
  const items = readUserItem<DiaryDeletion[]>(deletionStorageUser, deletionStorageKey, 'session')
  return Array.isArray(items) ? items : []
}

function rememberDelete(item: DiaryDeletion, queued: boolean) {
  if (userId.value !== deletionStorageUser) return
  const items = readPendingDeletes().filter((pending) => itemKey(pending) !== itemKey(item))
  if (queued) items.push({ id: item.id, type: item.type })
  writeUserItem(deletionStorageUser, deletionStorageKey, items.length ? items : null, 'session')
}

async function persistDelete(item: DiaryDeletion) {
  if (item.type === 'entry') await deleteEntry(item.id)
  else await deleteGroup(item.id)
  rememberDelete(item, false)
}

// A refresh ends the undo window. Finish any pending requests before reading the diary again.
const recoveredDeletes = Promise.all(readPendingDeletes().map(async (item) => {
  try {
    await persistDelete(item)
  } catch (e) {
    if (diaryActive) {
      rememberDelete(item, false)
      showNotification({ tone: 'danger', title: 'Záznam se nepodařilo smazat', detail: errorMessage(e) })
    }
  }
}))
const diary = useLoader(async () => {
  await recoveredDeletes
  return getDiaryDay(day.value)
})
const sessions = useLoader(() => getDaySessions(day.value))
const calendar = useLoader(async () => {
  await recoveredDeletes
  const from = startOfMonth(calendarMonth.value)
  const rows = await getDiaryCalendar(from, endOfMonth(from))
  return rows.filter((r) => r.has_entries).map((r) => r.day)
})
const weekStart = computed(() => startOfWeek(day.value))
const activityRecorded = recordActivity().catch(() => null)
const loginWeek = useLoader(async () => {
  await activityRecorded
  return getActivityDays(weekStart.value, addDays(weekStart.value, 6))
})

watch(day, (value) => {
  calendarMonth.value = value
  void diary.reload()
  void sessions.reload()
}, { immediate: true })
watch([calendarOpen, () => startOfMonth(calendarMonth.value)], ([open]) => {
  if (open) void calendar.reload()
})
watch(weekStart, () => void loginWeek.reload(), { immediate: true })

// The circles show the week of the selected day; clicking one opens that day.
const week = computed<LoginDayData[]>(() => {
  const active = new Set(loginWeek.data.value ?? [])
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart.value, i)
    const loggedIn = active.has(d)
    return {
      label: weekdayShort(d).toUpperCase(),
      loggedIn,
      today: d === today(),
      selected: d === day.value,
      date: d,
      ariaLabel: `${formatLongDate(d)}${d === today() ? ' (dnes)' : ''}, ${loggedIn ? 'přihlášeno' : 'bez přihlášení'}`,
    }
  })
})

const calendarModel = computed({
  get: () => day.value,
  set: (value: string) => goTo(value),
})

let calendarTrigger: HTMLButtonElement | null = null

function closeCalendar() {
  calendarTrigger?.focus({ preventScroll: true })
  calendarOpen.value = false
}

function toggleCalendar(event: MouseEvent) {
  if (calendarOpen.value) {
    closeCalendar()
    return
  }
  calendarTrigger = event.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null
  calendarMonth.value = day.value
  calendarOpen.value = true
}

// Deferred deletion with undo (#12): the row disappears at once, the server call follows after 5 s.
const UNDO_MS = 5000
const pendingDeletes = ref(new Map<string, {
  item: DiaryItem
  timer: ReturnType<typeof setTimeout> | null
  noticeId: number
}>())
const sectionKey = ref(0)

function itemKey(item: DiaryDeletion) {
  return `${item.type}:${item.id}`
}

function scheduleDelete(item: DiaryItem) {
  const key = itemKey(item)
  if (pendingDeletes.value.has(key)) return
  rememberDelete(item, true)
  const noticeId = showNotification({
    tone: 'danger',
    title: `„${item.name}“ smazáno`,
    action: { label: 'Vrátit zpět', run: () => undoDelete(key) },
    durationMs: UNDO_MS,
  })
  const timer = setTimeout(() => void commitDelete(key), UNDO_MS)
  pendingDeletes.value.set(key, { item, timer, noticeId })
}

async function commitDelete(key: string) {
  const pending = pendingDeletes.value.get(key)
  if (!pending || pending.timer === null) return
  clearTimeout(pending.timer)
  pending.timer = null
  dismissNotification(pending.noticeId)
  const { item } = pending
  try {
    await persistDelete(item)
  } catch (e) {
    if (diaryActive) {
      rememberDelete(item, false)
      showNotification({ tone: 'danger', title: `„${item.name}“ se nepodařilo smazat`, detail: errorMessage(e) })
      sectionKey.value++
    }
  } finally {
    if (diaryActive) {
      await diary.reload()
      if (diaryActive && calendarOpen.value) void calendar.reload()
    }
    pendingDeletes.value.delete(key)
  }
}

function undoDelete(key: string) {
  const pending = pendingDeletes.value.get(key)
  if (!pending || pending.timer === null) return
  clearTimeout(pending.timer)
  rememberDelete(pending.item, false)
  pendingDeletes.value.delete(key)
  sectionKey.value++
}

const allItems = computed<DiaryItem[]>(() => MEAL_ORDER.flatMap((m) => diary.data.value?.meals[m]?.items ?? []))
const foodImages = useLoader(() =>
  getFoodImages(allItems.value.flatMap((item) => item.type === 'entry' ? [item.food_id] : item.entries.map((entry) => entry.food_id))),
)
watch(allItems, () => void foodImages.reload())

function foodImage(foodId: number | null) {
  return foodId == null ? null : foodImages.data.value?.get(foodId)
}

function describe(item: DiaryItem): string {
  if (item.type === 'group') return `${item.entries.length} ${item.entries.length === 1 ? 'položka' : item.entries.length < 5 ? 'položky' : 'položek'}`
  const amount = `${num(item.amount)} ${item.base_unit}`
  const portion = item.portion_label ? `${item.servings !== 1 ? `${num(item.servings)} × ` : ''}${item.portion_label} · ${amount}` : amount
  return item.complete ? portion : `${portion} · neúplné údaje`
}

function mealItems(meal: MealType): MealItem[] {
  const data = diary.data.value
  if (!data) return []
  return (data.meals[meal]?.items ?? [])
    .filter((item) => !pendingDeletes.value.has(itemKey(item)))
    .map((item) => ({
      id: itemKey(item),
      name: item.name,
      imageUrl: item.type === 'entry' ? foodImage(item.food_id) : null,
      portion: describe(item),
      kcal: Math.round(item.energy_kcal),
      detailTo: item.type === 'entry' && item.food_id != null ? {
        path: `/zapis/potravina/${item.food_id}`,
        query: {
          den: data.day,
          cast: meal,
          mnozstvi: String(item.quantity),
          porce: String(item.servings),
          porceId: item.portion_id == null ? undefined : String(item.portion_id),
        },
      } : undefined,
    }))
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

const quickLogOpen = ref(false)
const quickLogMeal = ref<MealType | null>(null)
const quickLogSheet = useTemplateRef('quickLogSheet')
onBeforeRouteLeave(() => quickLogSheet.value?.dismiss())

function addFood(meal: MealType) {
  quickLogMeal.value = meal
  quickLogOpen.value = true
}

const MACRO_COLUMNS: readonly Macro[] = ['protein', 'carb', 'fat']
const totals = computed(() => diary.data.value?.totals)
const target = computed(() => diary.data.value?.target ?? null)

const macroRows = computed(() => {
  const t = totals.value
  const g = target.value
  return [
    { macro: 'protein' as const, label: 'Bílkoviny', current: t?.protein_g ?? 0, goal: g?.protein_g ?? 0 },
    { macro: 'carb' as const, label: 'Sacharidy', current: t?.carbs_g ?? 0, goal: g?.carbs_g ?? 0 },
    { macro: 'fat' as const, label: 'Tuky', current: t?.fat_g ?? 0, goal: g?.fat_g ?? 0 },
  ]
})

const detailGroups = computed<MacroDetailGroup[]>(() => {
  const t = totals.value
  if (!t) return []
  const g = target.value
  // Use the same defaults as suggest_nutrition_targets when a saved target omits these values.
  return [
    {
      macro: 'carb', title: 'Sacharidy', items: [
        { label: 'Cukry', current: t.sugars_g, goal: g ? g.sugars_g ?? Math.round(g.energy_kcal * 0.1 / 4) : null },
        { label: 'Vláknina', current: t.fiber_g, goal: g ? g.fiber_g ?? Math.round(g.energy_kcal / 1000 * 14) : null },
      ],
    },
    {
      macro: 'fat', title: 'Tuky', items: [
        { label: 'Nasycené mastné kyseliny', current: t.saturated_fat_g, goal: g ? g.saturated_fat_g ?? Math.round(g.energy_kcal * 0.1 / 9) : null },
      ],
    },
    { macro: 'protein', title: 'Další', fullWidth: true, items: [{ label: 'Sůl', current: t.salt_g, goal: g ? g.salt_g ?? 5 : null }] },
  ]
})
const detailsExpanded = ref(false)
const nutrientDefinitions = useLoader(getNutrients)
watch(detailsExpanded, (expanded) => {
  if (expanded && !nutrientDefinitions.data.value && !nutrientDefinitions.loading.value) {
    void nutrientDefinitions.reload()
  }
})

const displayedNutrients = new Set([
  'energy-kcal', 'energy-kj', 'proteins', 'carbohydrates', 'fat', 'sugars', 'fiber', 'saturated-fat', 'salt', 'water',
])
const additionalNutrients = computed(() => {
  const values = totals.value?.nutrients
  if (!values) return []
  return (nutrientDefinitions.data.value ?? []).flatMap((definition) => {
    const value = values[definition.code]
    return !displayedNutrients.has(definition.code) && typeof value === 'number' && Number.isFinite(value)
      ? [{ ...definition, amount: nutrientAmount(value, definition.unit) }]
      : []
  })
})

const waterAmounts = [100, 250, 500]
const waterLog = useMutation(logWater)
const waterEntry = ref<LogWaterInput | null>(null)
let waterErrorNotice: number | undefined

function dismissWaterError() {
  if (waterErrorNotice === undefined) return
  dismissNotification(waterErrorNotice)
  waterErrorNotice = undefined
}
watch(day, dismissWaterError)

async function saveWater() {
  const entry = waterEntry.value
  if (!entry || waterLog.state.value === 'pending') return
  dismissWaterError()
  const result = await waterLog.run(entry)
  if (!diaryActive) return
  if (!result) {
    if (entry.day === day.value && waterLog.error.value) {
      waterErrorNotice = showNotification({
        tone: 'danger',
        title: 'Vodu se nepodařilo zapsat',
        detail: waterLog.error.value,
        action: { label: 'Zkusit znovu', run: () => void saveWater() },
      })
    }
    return
  }
  waterEntry.value = null
  showNotification({ tone: 'success', title: 'Voda zapsána', detail: `${num(entry.quantity)} ml` })
  if (entry.day === day.value) await diary.reload()
  if (calendarOpen.value) void calendar.reload()
}

function addWater(quantity: number) {
  if (waterLog.state.value === 'pending' || diary.data.value?.day !== day.value) return
  if (waterLog.state.value !== 'error' || waterEntry.value?.day !== day.value || waterEntry.value.quantity !== quantity) {
    const hour = Number(new Intl.DateTimeFormat('cs-CZ', { hour: 'numeric', hourCycle: 'h23', timeZone: timeZone.value }).format(new Date()))
    const meal = hour < 11 ? 'breakfast' : hour < 17 ? 'lunch' : 'dinner'
    waterEntry.value = { day: day.value, meal, quantity }
    waterLog.reset()
  }
  void saveWater()
}

onBeforeUnmount(() => {
  diaryActive = false
  dismissWaterError()
  // Leaving the page confirms pending deletions immediately.
  for (const key of pendingDeletes.value.keys()) void commitDelete(key)
})

const activityItems = computed<ActivityItem[]>(() => [
  ...(sessions.data.value ?? []).map((s) => ({
    id: `session-${s.id}`,
    name: s.name,
    detail: duration(s.duration_seconds),
    kcal: s.energy_kcal,
    badge: s.status === 'aborted' ? 'Ukončeno předčasně' : undefined,
  })),
  ...(diary.data.value?.activities ?? []).map((a) => ({
    id: `activity-${a.id}`,
    name: a.activity_type,
    detail: `${a.duration_minutes} min${a.energy_kcal != null ? ' · vlastní odhad' : ''}`,
    kcal: a.energy_kcal,
  })),
])

function openActivity(item: ActivityItem) {
  const [type, id] = String(item.id).split('-')
  void router.push(type === 'session' ? `/trenink/historie/${id}` : `/zapis/aktivita/${id}`)
}
</script>

<template>
  <div class="stack diary">
    <div>
      <HomeHeader
        :title="profile?.display_name ? `Ahoj, ${profile.display_name}` : 'Deník'"
        :week="week"
        :streak-days="activity?.current_streak ?? 0"
        :day-picker-expanded="calendarOpen"
        account-label="Nastavení účtu"
        :avatar-url="profile?.avatar_url"
        :account-name="profile?.display_name || profile?.username"
        @pick-day="toggleCalendar"
        @select-day="goTo"
        @open-account="router.push('/nastaveni')"
      />
      <div class="diary__calendar" :class="{ 'diary__calendar--open': calendarOpen }" :inert="!calendarOpen" :aria-hidden="!calendarOpen || undefined">
        <div class="diary__calendar-clip">
          <DiaryMonthCalendar
            v-model="calendarModel"
            v-model:month="calendarMonth"
            class="diary__calendar-content"
            :today="today()"
            :logged-days="calendar.data.value ?? []"
            @close="closeCalendar"
          />
        </div>
      </div>
    </div>

    <div class="row-between">
      <DayNavigator :label="relativeDayLabel(day, today())" prev-label="Předchozí den" next-label="Další den" @prev="goTo(addDays(day, -1))" @next="goTo(addDays(day, 1))" />
      <AppButton v-if="!isToday" variant="text" @click="goTo(today())">Dnes</AppButton>
    </div>
    <p class="visually-hidden" aria-live="polite">Zobrazený den: {{ formatLongDate(day) }}</p>

    <PageState :loading="diary.loading.value && !diary.data.value" :error="diary.error.value" @retry="diary.reload">
      <template v-if="diary.data.value">
        <section class="card" aria-label="Příjem energie">
          <KcalHeader :consumed="Math.round(totals?.energy_kcal ?? 0)" :goal="Math.round(target?.energy_kcal ?? 0)" remaining-label="Zbývá" consumed-label="Snědeno" goal-label="Cíl" />
          <p v-if="!target" class="notice text-body-sm">
            Pro tento den nemáš nastavený cíl. <RouterLink to="/nastaveni/cile">Nastavit cíl</RouterLink>
          </p>
          <div class="diary__macros">
            <MacroProgress v-for="m in macroRows" :key="m.macro" :macro="m.macro" :label="m.label" :current="m.current" :goal="m.goal" unit="g" fill />
          </div>
          <MacroDetails v-model:expanded="detailsExpanded" :groups="detailGroups" :columns="MACRO_COLUMNS" show-label="Zobrazit podrobnosti" hide-label="Skrýt podrobnosti" unit="g">
            <template #additional>
              <p v-if="nutrientDefinitions.loading.value" class="muted text-body-xs" role="status">Načítám další živiny…</p>
              <div v-else-if="nutrientDefinitions.error.value" class="stack-sm">
                <p class="danger-text text-body-xs" role="alert">{{ nutrientDefinitions.error.value }}</p>
                <AppButton variant="secondary" @click="nutrientDefinitions.reload">Načíst znovu</AppButton>
              </div>
              <dl v-else-if="additionalNutrients.length" class="diary__nutrients text-body-xs">
                <div v-for="nutrient in additionalNutrients" :key="nutrient.code">
                  <dt>{{ nutrient.name_cs }}</dt>
                  <dd class="text-body-xs-semibold">{{ nutrient.amount }}</dd>
                </div>
              </dl>
            </template>
          </MacroDetails>
          <p v-if="(totals?.incomplete_entries ?? 0) > 0" class="notice notice--warning text-body-xs">
            {{ totals?.incomplete_entries }} {{ totals?.incomplete_entries === 1 ? 'položka nemá' : 'položky nemají' }} úplné nutriční údaje;
            chybějící hodnoty se do součtů nepočítají jako nula, ale nejsou známé.
          </p>
        </section>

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
        <FoodImageCredit v-if="foodImages.data.value?.size" />

        <section class="card" aria-labelledby="water-title">
          <h2 id="water-title" class="visually-hidden">Pitný režim</h2>
          <WaterCounter :amount-ml="diary.data.value.water.ml" :goal-ml="diary.data.value.water.target_ml" />
          <div class="diary__water-buttons" role="group" aria-label="Přidat vodu">
            <AppButton
              v-for="amount in waterAmounts"
              :key="amount"
              variant="secondary"
              :busy="waterLog.state.value === 'pending' && waterEntry?.quantity === amount && waterEntry.day === day"
              :disabled="waterLog.state.value === 'pending' || diary.data.value.day !== day"
              @click="addWater(amount)"
            >+{{ amount }} ml</AppButton>
          </div>
        </section>

        <ActivitySection :items="activityItems" note="Odcvičené tréninky se sem zapíšou automaticky. Aktivita nemění denní cíl příjmu." @add="router.push('/trenink')" @open="openActivity" />
        <p v-if="sessions.error.value" class="danger-text text-body-xs" role="alert">Tréninky se nepodařilo načíst: {{ sessions.error.value }}</p>
      </template>
    </PageState>

    <AppDialog v-model:open="groupDialogOpen" :title="groupDialog?.name ?? ''" description="Složené jídlo">
      <ul v-if="groupDialog" class="list-reset">
        <li v-for="e in groupDialog.entries" :key="e.id" class="list-row">
          <RouterLink :to="`/zapis/zaznam/${e.id}`" class="diary__group-food">
            <FoodImage :src="foodImage(e.food_id)" :size="40" />
            <span>{{ e.name }}</span>
          </RouterLink>
          <span class="text-body-sm">{{ num(e.amount) }} {{ e.base_unit }} · {{ Math.round(e.energy_kcal) }} kcal</span>
        </li>
      </ul>
    </AppDialog>

    <LoggingSheet ref="quickLogSheet" v-model:open="quickLogOpen" label="Rychlý zápis">
      <QuickLogPanel :day="day" :initial-meal="quickLogMeal" variant="sheet" @update:day="goTo" @close="quickLogOpen = false" />
    </LoggingSheet>
  </div>
</template>

<style scoped>
.diary__calendar {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
}

.diary__calendar--open {
  grid-template-rows: 1fr;
  opacity: 1;
}

.diary__calendar-clip {
  min-height: 0;
  overflow: clip;
}

.diary__calendar-content {
  margin-top: var(--space-lg);
}

@media (prefers-reduced-motion: no-preference) {
  .diary__calendar {
    transition: grid-template-rows 220ms cubic-bezier(.2, .75, .25, 1), opacity 150ms ease-out;
  }
}

.diary__macros {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  /* Same columns and gap as the MacroDetails grid, so details stay under their macro at any width. */
  gap: var(--space-lg);
  width: 100%;
}

.diary__nutrients {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: var(--space-lg);
  margin: 0;
}

.diary__nutrients > div {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--space-xs);
  padding: var(--space-sm) 0;
  border-top: 1px solid var(--color-neutral-200);
  overflow-wrap: anywhere;
}

.diary__nutrients dd {
  margin: 0;
}

@media (min-width: 520px) {
  .diary__nutrients > div {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--space-md);
  }

  .diary__nutrients dd {
    text-align: right;
  }
}

.diary__group-food {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  overflow-wrap: anywhere;
}

.diary__water-buttons {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-sm);
}

.diary__water-buttons > button {
  padding-inline: var(--space-xs);
}
</style>
