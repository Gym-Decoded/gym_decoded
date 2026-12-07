<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { useSession } from '../../lib/session'
import { PUSH_ENABLED } from '../../lib/config'
import { MEAL_LABELS, type MealType } from '../../lib/nutrition'
import { getReminders, updateReminder, type Reminder } from '../../lib/api/settings'

const { timeZone } = useSession()

const KIND_ORDER = ['meal', 'water', 'workout', 'daily_check']
// Meal reminders follow the time of day, so the afternoon snack comes before dinner.
const MEAL_ORDER: (MealType | null)[] = ['breakfast', 'lunch', 'snack', 'dinner']
const WEEKDAYS = [
  { value: 1, label: 'Po' },
  { value: 2, label: 'Út' },
  { value: 3, label: 'St' },
  { value: 4, label: 'Čt' },
  { value: 5, label: 'Pá' },
  { value: 6, label: 'So' },
  { value: 7, label: 'Ne' },
]

function title(r: Reminder): string {
  if (r.kind === 'meal') return r.meal ? `Jídlo – ${MEAL_LABELS[r.meal]}` : 'Jídlo'
  if (r.kind === 'water') return 'Pitný režim'
  if (r.kind === 'workout') return 'Trénink'
  return 'Denní kontrola zápisu'
}

const hhmm = (t: string) => t.slice(0, 5)

const reminders = useLoader(async () => {
  const rows = await getReminders()
  return rows.sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal),
  )
})
void reminders.reload()

const savingId = ref<number | null>(null)
const errors = ref<Record<number, string>>({})
const savedId = ref<number | null>(null)

async function patch(r: Reminder, change: Parameters<typeof updateReminder>[1]) {
  const nextErrors = { ...errors.value }
  delete nextErrors[r.id]
  errors.value = nextErrors
  savingId.value = r.id
  savedId.value = null
  try {
    const updated = await updateReminder(r.id, change)
    Object.assign(r, updated)
    savedId.value = r.id
  } catch (e) {
    errors.value = { ...errors.value, [r.id]: errorMessage(e, 'Připomínku se nepodařilo uložit.') }
  } finally {
    savingId.value = null
  }
}

function setTime(r: Reminder, index: number, value: string) {
  if (!/^\d{2}:\d{2}$/.test(value)) return
  const times = r.times.map(hhmm)
  times[index] = value
  void patch(r, { times: [...new Set(times)].sort() })
}

function toggleDay(r: Reminder, day: number) {
  const days = r.weekdays.includes(day) ? r.weekdays.filter((d) => d !== day) : [...r.weekdays, day].sort()
  if (!days.length) {
    errors.value = { ...errors.value, [r.id]: 'Vyber alespoň jeden den.' }
    return
  }
  void patch(r, { weekdays: days })
}

function setInterval(r: Reminder, minutes: number) {
  void patch(r, { interval_minutes: minutes })
}

function setWindow(r: Reminder, start: string, end: string) {
  if (!start || !end || start >= end) {
    errors.value = { ...errors.value, [r.id]: 'Začátek musí být před koncem.' }
    return
  }
  void patch(r, { window_start: start, window_end: end })
}

// Device permission is separate from the saved preference: a reminder can be on while this device blocks notifications.
type PermissionState = NotificationPermission | 'unsupported'
const permission = ref<PermissionState>(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
const refreshPermission = () => {
  if (typeof Notification !== 'undefined') permission.value = Notification.permission
}
onMounted(() => document.addEventListener('visibilitychange', refreshPermission))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', refreshPermission))

async function askPermission() {
  if (typeof Notification === 'undefined') return
  permission.value = await Notification.requestPermission()
}

const permissionText = computed(() => {
  switch (permission.value) {
    case 'granted':
      return 'Oznámení jsou v tomto zařízení povolená.'
    case 'denied':
      return 'Oznámení jsou v tomto prohlížeči zablokovaná. Povolíš je v nastavení webu v prohlížeči; připomínky zůstanou uložené.'
    case 'unsupported':
      return 'Tento prohlížeč oznámení nepodporuje. Připomínky zůstanou uložené pro jiná zařízení.'
    default:
      return 'Oznámení zatím nejsou povolená. Uložené připomínky se do tohoto zařízení nedoručí, dokud je nepovolíš.'
  }
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Připomínky" back="/nastaveni" back-label="Nastavení" />
    <section class="card stack-sm" aria-labelledby="device-heading">
      <h2 id="device-heading" class="text-body-md-semibold">Oprávnění zařízení</h2>
      <p class="text-body-sm" :class="{ 'danger-text': permission === 'denied' }" role="status">{{ permissionText }}</p>
      <AppButton v-if="permission === 'default'" variant="secondary" @click="askPermission">Povolit oznámení</AppButton>
      <p v-if="!PUSH_ENABLED" class="text-body-xs muted">Doručování oznámení ze serveru se spustí po nasazení push služby. Nastavení se ukládá už teď.</p>
      <p class="text-body-xs muted">Časy platí v tvém časovém pásmu ({{ timeZone }}).</p>
    </section>
    <PageState :loading="reminders.loading.value && !reminders.data.value" :error="reminders.error.value" @retry="reminders.reload">
      <ul class="list-reset stack-sm">
        <li v-for="r in reminders.data.value ?? []" :key="r.id" class="card stack-sm">
          <label class="row-between">
            <span class="text-body-md-semibold">{{ title(r) }}</span>
            <input type="checkbox" role="switch" :checked="r.enabled" :disabled="savingId === r.id" :aria-label="`${title(r)}: zapnuto`" @change="patch(r, { enabled: ($event.target as HTMLInputElement).checked })" />
          </label>
          <template v-if="r.enabled">
            <div v-if="r.times.length" class="row">
              <label v-for="(t, i) in r.times" :key="i" class="text-body-sm">
                Čas
                <input type="time" class="select" :value="hhmm(t)" @change="setTime(r, i, ($event.target as HTMLInputElement).value)" />
              </label>
            </div>
            <template v-if="r.interval_minutes">
              <label class="text-body-sm">
                Interval
                <select class="select" :value="r.interval_minutes" @change="setInterval(r, Number(($event.target as HTMLSelectElement).value))">
                  <option v-for="m in [30, 60, 90, 120, 180, 240]" :key="m" :value="m">každých {{ m >= 60 ? `${m / 60} h` : `${m} min` }}</option>
                </select>
              </label>
              <div class="row">
                <label class="text-body-sm">Od <input :id="`ws-${r.id}`" type="time" class="select" :value="hhmm(r.window_start ?? '08:00')" @change="setWindow(r, ($event.target as HTMLInputElement).value, hhmm(r.window_end ?? '20:00'))" /></label>
                <label class="text-body-sm">Do <input type="time" class="select" :value="hhmm(r.window_end ?? '20:00')" @change="setWindow(r, hhmm(r.window_start ?? '08:00'), ($event.target as HTMLInputElement).value)" /></label>
              </div>
            </template>
            <fieldset v-if="r.kind === 'workout'" class="stack-sm plain">
              <legend class="text-body-sm-semibold">Tréninkové dny</legend>
              <div class="row">
                <button v-for="d in WEEKDAYS" :key="d.value" type="button" class="chip" :aria-pressed="r.weekdays.includes(d.value)" @click="toggleDay(r, d.value)">{{ d.label }}</button>
              </div>
            </fieldset>
          </template>
          <p v-if="errors[r.id]" class="danger-text text-body-xs" role="alert">{{ errors[r.id] }}</p>
          <p v-else-if="savingId === r.id" class="text-body-xs muted" role="status">Ukládám…</p>
          <p v-else-if="savedId === r.id" class="success-text text-body-xs" role="status">Uloženo</p>
        </li>
      </ul>
    </PageState>
  </div>
</template>

<style scoped>
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
