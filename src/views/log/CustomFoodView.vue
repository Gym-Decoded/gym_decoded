<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import { useSession } from '../../lib/session'
import { useLoader, useMutation } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { parseDecimal } from '../../lib/format'
import { readUserItem, writeUserItem } from '../../lib/storage'
import { createCustomFood, deleteCustomFood, getFood, getNutrients, updateCustomFood, type FoodKind } from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()
const { userId } = useSession()

const editId = computed(() => (route.params.id ? Number(route.params.id) : null))
const FIELDS = [
  { code: 'energy-kcal', label: 'Energie', unit: 'kcal', required: true },
  { code: 'proteins', label: 'Bílkoviny', unit: 'g' },
  { code: 'carbohydrates', label: 'Sacharidy', unit: 'g' },
  { code: 'sugars', label: 'z toho cukry', unit: 'g' },
  { code: 'fat', label: 'Tuky', unit: 'g' },
  { code: 'saturated-fat', label: 'z toho nasycené', unit: 'g' },
  { code: 'fiber', label: 'Vláknina', unit: 'g' },
  { code: 'salt', label: 'Sůl', unit: 'g' },
] as const
const primaryCodes = new Set<string>(FIELDS.map((field) => field.code))

interface Form {
  name: string
  brand: string
  kind: FoodKind
  base_unit: 'g' | 'ml'
  barcode: string
  values: Record<string, string>
}

const form = reactive<Form>({
  name: typeof route.query.nazev === 'string' ? route.query.nazev : '',
  brand: '',
  kind: 'food',
  base_unit: 'g',
  barcode: typeof route.query.kod === 'string' ? route.query.kod : '',
  values: Object.fromEntries(FIELDS.map((f) => [f.code, ''])),
})
const loading = ref(false)
const loadError = ref<string | null>(null)
const submitted = ref(false)
const confirmDelete = ref(false)
const deleteError = ref<string | null>(null)
const definitions = useLoader(getNutrients)
const nutrientQuery = ref('')
const extraSection = ref<HTMLDetailsElement | null>(null)
const extraFields = computed(() =>
  (definitions.data.value ?? []).filter((definition) => !primaryCodes.has(definition.code)),
)
function normalize(text: string) {
  return text.trim().toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '')
}
const visibleExtraFields = computed(() => {
  const query = normalize(nutrientQuery.value)
  return extraFields.value.filter((field) =>
    Boolean(form.values[field.code]?.trim()) ||
    (query && (normalize(field.name_cs).includes(query) || field.code.includes(query))),
  )
})

function loadExtraFields(event: Event) {
  const details = event.currentTarget as HTMLDetailsElement
  if (details.open && !definitions.data.value && !definitions.loading.value) void definitions.reload()
}

const draftKey = 'custom-food-new'
if (!editId.value) {
  const saved = readUserItem<Form>(userId.value ?? undefined, draftKey)
  if (saved && !form.name) Object.assign(form, saved)
}

async function load() {
  if (!editId.value) return
  loading.value = true
  loadError.value = null
  try {
    const food = await getFood(editId.value)
    if (!food || food.owner_id !== userId.value) throw Object.assign(new Error('not found'), { code: 'P0002' })
    form.name = food.name
    form.brand = food.brand ?? ''
    form.kind = food.kind
    form.base_unit = food.base_unit
    form.barcode = food.barcode ?? ''
    const n = food.nutrients as Record<string, number>
    form.values = Object.fromEntries(Object.entries(n).map(([code, value]) => [code, String(value).replace('.', ',')]))
  } catch (e) {
    loadError.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
void load()

function persistDraft() {
  if (!editId.value) writeUserItem(userId.value ?? undefined, draftKey, form)
}

const errors = computed(() => {
  const out: Record<string, string | null> = {}
  out.name = form.name.trim().length < 1 ? 'Zadej název.' : null
  out.barcode = form.barcode && !/^\d{6,14}$/.test(form.barcode) ? 'Kód musí mít 6–14 číslic.' : null
  for (const f of FIELDS) {
    const raw = form.values[f.code] ?? ''
    if (!raw.trim()) {
      out[f.code] = 'required' in f && f.required ? 'Energie je povinná.' : null
      continue
    }
    const v = parseDecimal(raw)
    const max = f.code === 'energy-kcal' ? 950 : 100
    out[f.code] = v == null || v < 0 || v > max ? `Zadej číslo 0–${max}.` : null
  }
  for (const field of extraFields.value) {
    const raw = form.values[field.code]?.trim()
    if (!raw) continue
    const value = parseDecimal(raw)
    if (value == null || value < 0) out[field.code] = 'Zadej nezáporné číslo.'
  }
  return out
})

function payload() {
  const nutrients: Record<string, number> = {}
  for (const [code, raw] of Object.entries(form.values)) {
    const value = parseDecimal(raw)
    if (value != null) nutrients[code] = value
  }
  return {
    name: form.name.trim(),
    brand: form.brand.trim() || null,
    kind: form.kind,
    base_unit: form.base_unit,
    barcode: form.barcode.trim() || null,
    nutrients,
  }
}

const save = useMutation(async (requestId: string) =>
  editId.value ? updateCustomFood(editId.value, payload()) : createCustomFood(requestId, payload()),
)

async function submit() {
  submitted.value = true
  persistDraft()
  if (Object.values(errors.value).some(Boolean)) {
    if (extraSection.value && extraFields.value.some((field) => errors.value[field.code])) {
      extraSection.value.open = true
    }
    return
  }
  const food = await save.run()
  if (!food) return
  writeUserItem(userId.value ?? undefined, draftKey, null)
  await router.push({ path: `/zapis/potravina/${food.id}`, query: { den: route.query.den, cast: route.query.cast } })
}

async function remove() {
  if (!editId.value) return
  deleteError.value = null
  try {
    await deleteCustomFood(editId.value)
    confirmDelete.value = false
    await router.push('/zapis/jidlo')
  } catch (e) {
    deleteError.value = errorMessage(e)
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader :title="editId ? 'Upravit vlastní potravinu' : 'Vlastní potravina'" back="/zapis/jidlo" back-label="Hledání" />
    <PageState :loading="loading" :error="loadError" @retry="load">
      <form class="card" novalidate @submit.prevent="submit" @input="persistDraft">
        <AppField v-model="form.name" label="Název" required :maxlength="200" :error="submitted ? errors.name : null" />
        <AppField v-model="form.brand" label="Značka (nepovinné)" :maxlength="120" />
        <div class="row">
          <button type="button" class="chip" :aria-pressed="form.kind === 'food'" @click="(form.kind = 'food'), (form.base_unit = 'g')">Jídlo</button>
          <button type="button" class="chip" :aria-pressed="form.kind === 'drink'" @click="form.kind = 'drink'">Nápoj</button>
        </div>
        <label class="stack-sm">
          <span class="text-body-sm-semibold">Hodnoty jsou uvedené na</span>
          <select v-model="form.base_unit" class="select">
            <option value="g">100 g</option>
            <option value="ml">100 ml</option>
          </select>
        </label>
        <AppField v-model="form.barcode" label="Čárový kód (nepovinné)" inputmode="numeric" :error="submitted ? errors.barcode : null" />
        <fieldset class="grid-2 nutrients">
          <legend class="text-body-sm-semibold">Nutriční hodnoty na 100 {{ form.base_unit }}</legend>
          <AppField
            v-for="f in FIELDS"
            :key="f.code"
            v-model="form.values[f.code]"
            :label="f.label"
            inputmode="decimal"
            :suffix="f.unit"
            :required="'required' in f && f.required"
            :error="submitted ? errors[f.code] : null"
          />
        </fieldset>
        <details ref="extraSection" @toggle="loadExtraFields">
          <summary class="text-body-sm-semibold">Další živiny (nepovinné)</summary>
          <div class="stack-sm extra-nutrients">
            <p v-if="definitions.loading.value" class="muted text-body-xs" role="status">Načítám živiny…</p>
            <template v-else-if="definitions.error.value">
              <p class="danger-text text-body-xs" role="alert">{{ definitions.error.value }}</p>
              <AppButton variant="secondary" @click="definitions.reload">Načíst znovu</AppButton>
            </template>
            <template v-else>
              <AppField v-model="nutrientQuery" label="Hledat živinu" type="search" placeholder="Např. vitamin C, železo nebo škrob" @keydown.enter.prevent />
              <p v-if="nutrientQuery.trim() && !visibleExtraFields.length" class="muted text-body-xs">Žádná odpovídající živina.</p>
              <div v-if="visibleExtraFields.length" class="grid-2">
                <AppField
                  v-for="field in visibleExtraFields"
                  :key="field.code"
                  v-model="form.values[field.code]"
                  :label="field.name_cs"
                  :suffix="field.unit"
                  inputmode="decimal"
                  :error="submitted ? errors[field.code] : null"
                />
              </div>
            </template>
          </div>
        </details>
        <p class="muted text-body-xs">Prázdné pole znamená „neuvedeno“, nikoli nulu. Potravina je soukromá a vidíš ji jen ty.</p>
        <div class="form-actions">
          <AppButton type="submit" :busy="save.state.value === 'pending'">{{ editId ? 'Uložit změny' : 'Uložit a pokračovat k zápisu' }}</AppButton>
          <AppButton v-if="editId" variant="secondary" @click="confirmDelete = true">Smazat potravinu</AppButton>
        </div>
        <SaveStatus :state="save.state.value" :error="save.error.value" @retry="submit" />
      </form>
    </PageState>
    <AppDialog v-model:open="confirmDelete" title="Smazat potravinu?" description="Dříve zapsané záznamy v deníku zůstanou beze změny.">
      <p v-if="deleteError" class="danger-text text-body-sm" role="alert">{{ deleteError }}</p>
      <template #actions>
        <AppButton variant="secondary" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" @click="remove">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.nutrients {
  margin: 0;
  padding: 0;
  border: 0;
}

.nutrients legend {
  margin-bottom: var(--space-md);
}

summary {
  cursor: pointer;
}

.extra-nutrients {
  margin-top: var(--space-md);
}
</style>
