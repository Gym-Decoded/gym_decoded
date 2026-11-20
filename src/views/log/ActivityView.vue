<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import { useSession } from '../../lib/session'
import { useMutation } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { isIsoDate } from '../../lib/dates'
import { parseDecimal } from '../../lib/format'
import { deleteActivity, getActivity, saveActivity } from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const TYPES = ['Chůze', 'Běh', 'Kolo', 'Plavání', 'Turistika', 'Jóga', 'Tanec']
const editId = computed(() => (route.params.id ? Number(route.params.id) : null))

const form = reactive({
  type: 'Chůze',
  date: isIsoDate(route.query.den) ? route.query.den : today(),
  duration: '30',
  energy: '',
  note: '',
})
const submitted = ref(false)
const loading = ref(false)
const loadError = ref<string | null>(null)
const deleteBusy = ref(false)

async function load() {
  if (!editId.value) return
  loading.value = true
  loadError.value = null
  try {
    const a = await getActivity(editId.value)
    if (!a) throw Object.assign(new Error('not found'), { code: 'P0002' })
    form.type = a.activity_type
    form.date = a.logged_on
    form.duration = String(a.duration_minutes)
    form.energy = a.energy_kcal != null ? String(a.energy_kcal) : ''
    form.note = a.note ?? ''
  } catch (e) {
    loadError.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
void load()

const errors = computed(() => {
  const d = parseDecimal(form.duration)
  const e = form.energy.trim() ? parseDecimal(form.energy) : null
  return {
    type: form.type.trim().length === 0 || form.type.length > 60 ? 'Zadej druh aktivity.' : null,
    duration: d == null || !Number.isInteger(d) || d < 1 || d > 1440 ? 'Délka musí být 1–1440 minut.' : null,
    energy: form.energy.trim() && (e == null || e < 0 || e > 10000) ? 'Zadej 0–10 000 kcal nebo pole nech prázdné.' : null,
    date: !isIsoDate(form.date) ? 'Zadej datum.' : null,
  }
})

const save = useMutation((requestId: string) =>
  saveActivity(requestId, editId.value, {
    logged_on: form.date,
    activity_type: form.type.trim(),
    duration_minutes: Number(parseDecimal(form.duration)),
    energy_kcal: form.energy.trim() ? parseDecimal(form.energy) : null,
    note: form.note.trim() || null,
  }),
)

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const saved = await save.run()
  if (saved) await router.push({ path: '/denik', query: form.date === today() ? {} : { den: form.date } })
}

async function remove() {
  if (!editId.value) return
  deleteBusy.value = true
  try {
    await deleteActivity(editId.value)
    await router.push({ path: '/denik', query: { den: form.date } })
  } catch (e) {
    loadError.value = errorMessage(e)
  } finally {
    deleteBusy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader :title="editId ? 'Upravit aktivitu' : 'Pohybová aktivita'" back="/denik" back-label="Deník" />
    <PageState :loading="loading" :error="loadError" @retry="load">
      <form class="card" novalidate @submit.prevent="submit">
        <fieldset class="stack-sm activity-types">
          <legend class="text-body-sm-semibold">Druh</legend>
          <div class="row">
            <button v-for="t in TYPES" :key="t" type="button" class="chip" :aria-pressed="form.type === t" @click="form.type = t">{{ t }}</button>
          </div>
        </fieldset>
        <AppField v-model="form.type" label="Vlastní název" :maxlength="60" :error="submitted ? errors.type : null" />
        <AppField v-model="form.date" label="Datum" type="date" :error="submitted ? errors.date : null" />
        <AppField v-model="form.duration" label="Délka" inputmode="numeric" suffix="min" :error="submitted ? errors.duration : null" />
        <AppField
          v-model="form.energy"
          label="Energetický výdej (nepovinné)"
          inputmode="decimal"
          suffix="kcal"
          hint="Jen tvůj vlastní odhad – aplikace výdej nedopočítává a nemění podle něj denní cíl."
          :error="submitted ? errors.energy : null"
        />
        <AppField v-model="form.note" label="Poznámka" multiline :maxlength="500" />
        <div class="form-actions">
          <AppButton type="submit" :busy="save.state.value === 'pending'">Uložit</AppButton>
          <AppButton v-if="editId" variant="secondary" :busy="deleteBusy" @click="remove">Smazat</AppButton>
        </div>
        <SaveStatus :state="save.state.value" :error="save.error.value" @retry="submit" />
      </form>
    </PageState>
  </div>
</template>

<style scoped>
.activity-types {
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
