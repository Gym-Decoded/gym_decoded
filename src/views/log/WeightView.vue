<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import StatisticsPagination from '../../components/statistics/StatisticsPagination.vue'
import { useSession } from '../../lib/session'
import { useLoader, useMutation } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { formatDate, isIsoDate, formatTime } from '../../lib/dates'
import { num, parseDecimal } from '../../lib/format'
import { WEIGHT_PAGE, addWeight, deleteWeight, listWeights, updateWeight, type WeightEntry } from '../../lib/api/diary'

const route = useRoute()
const { today, timeZone } = useSession()

const date = ref(isIsoDate(route.query.den) ? route.query.den : today())
const weight = ref('')
const submitted = ref(false)

const MIN = 20
const MAX = 400

function weightError(text: string): string | null {
  const v = parseDecimal(text)
  if (v == null) return 'Zadej hmotnost v kg, např. 72,4.'
  if (v < MIN || v > MAX) return `Hmotnost musí být mezi ${MIN} a ${MAX} kg.`
  return null
}

const error = computed(() => (submitted.value ? weightError(weight.value) : null))
const dateError = computed(() => (submitted.value && (!isIsoDate(date.value) || date.value > today()) ? 'Datum nesmí být v budoucnosti.' : null))

const page = ref(1)
const history = useLoader(() => listWeights(page.value))
void history.reload()

const save = useMutation((requestId: string) => addWeight(requestId, date.value, parseDecimal(weight.value)!))

async function submit() {
  submitted.value = true
  if (error.value || dateError.value) return
  const saved = await save.run()
  if (saved) {
    weight.value = ''
    submitted.value = false
    page.value = 1
    await history.reload()
  }
}

async function changePage(p: number) {
  page.value = p
  await history.reload()
}

const editing = ref<WeightEntry | null>(null)
const editWeight = ref('')
const editDate = ref('')
const editError = ref<string | null>(null)
const editBusy = ref(false)
const editOpen = computed({ get: () => editing.value !== null, set: (v) => { if (!v) editing.value = null } })

function openEdit(entry: WeightEntry) {
  editing.value = entry
  editWeight.value = String(entry.weight_kg).replace('.', ',')
  editDate.value = entry.measured_on
  editError.value = null
}

async function saveEdit() {
  if (!editing.value) return
  const message = weightError(editWeight.value)
  if (message) {
    editError.value = message
    return
  }
  editBusy.value = true
  try {
    await updateWeight(editing.value.id, editDate.value, parseDecimal(editWeight.value)!)
    editing.value = null
    await history.reload()
  } catch (e) {
    editError.value = errorMessage(e)
  } finally {
    editBusy.value = false
  }
}

async function removeEdit() {
  if (!editing.value) return
  editBusy.value = true
  try {
    await deleteWeight(editing.value.id)
    editing.value = null
    await history.reload()
  } catch (e) {
    editError.value = errorMessage(e)
  } finally {
    editBusy.value = false
  }
}

const pageCount = computed(() => Math.max(1, Math.ceil((history.data.value?.total ?? 0) / WEIGHT_PAGE)))
</script>

<template>
  <div class="stack">
    <PageHeader title="Hmotnost" back="/denik" back-label="Deník" />
    <form class="card" novalidate @submit.prevent="submit">
      <h2 class="text-body-md-semibold">Nové měření</h2>
      <AppField v-model="weight" label="Hmotnost" inputmode="decimal" suffix="kg" :error="error" hint="Desetinnou čárku i tečku lze použít." />
      <AppField v-model="date" label="Datum" type="date" :error="dateError" />
      <p class="muted text-body-xs">Za den můžeš uložit více měření. Grafy používají poslední měření daného dne.</p>
      <AppButton type="submit" :busy="save.state.value === 'pending'">Uložit</AppButton>
      <SaveStatus :state="save.state.value" :error="save.error.value" @retry="submit" />
    </form>

    <section class="card" aria-labelledby="weight-history">
      <h2 id="weight-history" class="text-body-md-semibold">Historie</h2>
      <PageState :loading="history.loading.value" :error="history.error.value" :empty="!history.data.value?.rows.length" empty-title="Zatím žádné měření" @retry="history.reload">
        <ul class="list-reset">
          <li v-for="w in history.data.value?.rows" :key="w.id" class="list-row">
            <span>
              <span class="text-body-sm-semibold">{{ num(w.weight_kg) }} kg</span>
              <span class="muted text-body-xs"> · {{ formatDate(w.measured_on) }} {{ formatTime(w.measured_at, timeZone) }}</span>
            </span>
            <button type="button" class="link-button text-body-sm" :aria-label="`Upravit měření ${num(w.weight_kg)} kg z ${formatDate(w.measured_on)}`" @click="openEdit(w)">Upravit</button>
          </li>
        </ul>
        <StatisticsPagination v-if="pageCount > 1" :model-value="page" :page-count="pageCount" @update:model-value="changePage" />
      </PageState>
    </section>

    <AppDialog v-model:open="editOpen" title="Upravit měření">
      <div class="stack-sm">
        <AppField v-model="editWeight" label="Hmotnost" inputmode="decimal" suffix="kg" />
        <AppField v-model="editDate" label="Datum" type="date" />
        <p v-if="editError" class="danger-text text-body-sm" role="alert">{{ editError }}</p>
      </div>
      <template #actions>
        <AppButton variant="secondary" :disabled="editBusy" @click="removeEdit">Smazat</AppButton>
        <AppButton :busy="editBusy" @click="saveEdit">Uložit</AppButton>
      </template>
    </AppDialog>
  </div>
</template>
