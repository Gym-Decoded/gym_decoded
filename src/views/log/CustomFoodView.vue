<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import { useSession } from '../../lib/session'
import { useLoader, useMutation } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { parseDecimal } from '../../lib/format'
import { readUserItem, writeUserItem } from '../../lib/storage'
import { logRoute, useLoggingContext } from '../../lib/logging-route'
import { showNotification } from '../../lib/notifications'
import { KEY_NUTRIENTS } from '../../lib/nutrition'
import { createCustomFood, deleteCustomFood, getFood, getNutrients, updateCustomFood, type CustomFoodInput, type FoodKind } from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()
const { userId } = useSession()
const { day, meal } = useLoggingContext()
const mealsRoute = computed(() => logRoute('/zapis/moje-jidla', day.value, meal.value))

const editId = computed(() => (route.params.id ? Number(route.params.id) : null))
const primaryCodes = new Set<string>(KEY_NUTRIENTS.map((field) => field.code))
const isRequired = (code: string) => code === 'energy-kcal'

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
  barcode: '',
  values: Object.fromEntries(KEY_NUTRIENTS.map((f) => [f.code, ''])),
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
  if (typeof route.query.kod === 'string') form.barcode = route.query.kod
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
  for (const f of KEY_NUTRIENTS) {
    const raw = form.values[f.code] ?? ''
    if (!raw.trim()) {
      out[f.code] = isRequired(f.code) ? 'Energie je povinná.' : null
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

const save = useMutation(async (requestId: string, input: CustomFoodInput) =>
  editId.value ? updateCustomFood(editId.value, input) : createCustomFood(requestId, input),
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
  const owner = userId.value
  const food = await save.run(payload())
  if (!food || owner !== userId.value) return
  if (!editId.value) writeUserItem(owner ?? undefined, draftKey, null)
  showNotification({ tone: 'success', title: 'Jídlo uloženo', detail: food.name })
  await router.push(mealsRoute.value)
}

async function remove() {
  if (!editId.value) return
  deleteError.value = null
  try {
    await deleteCustomFood(editId.value)
    confirmDelete.value = false
    await router.push(mealsRoute.value)
  } catch (e) {
    deleteError.value = errorMessage(e)
  }
}
</script>

<template>
  <div class="food-editor stack">
    <PageHeader :title="editId ? 'Upravit jídlo' : 'Nové jídlo'" :back="mealsRoute" back-label="Moje jídla" />
    <PageState :loading="loading" :error="loadError" @retry="load">
      <form class="stack" novalidate @submit.prevent="submit" @input="persistDraft">
        <section class="card food-details" aria-label="Údaje o jídle">
          <div class="food-kind" role="group" aria-label="Typ potraviny">
            <button type="button" class="chip" :aria-pressed="form.kind === 'food'" @click="(form.kind = 'food'), (form.base_unit = 'g')">Jídlo</button>
            <button type="button" class="chip" :aria-pressed="form.kind === 'drink'" @click="form.kind = 'drink'">Nápoj</button>
          </div>
          <AppField v-model="form.name" label="Název" required :maxlength="200" :error="submitted ? errors.name : null" />
          <div class="food-fields">
            <AppField v-model="form.brand" label="Značka (nepovinné)" :maxlength="120" />
            <AppField v-model="form.barcode" label="Čárový kód (nepovinné)" inputmode="numeric" :error="submitted ? errors.barcode : null" />
          </div>
        </section>
        <section class="card food-details" aria-labelledby="food-nutrition-title">
          <h2 id="food-nutrition-title" class="text-body-lg-semibold">Nutriční hodnoty na 100 {{ form.base_unit }}</h2>
          <AppField v-model="form.base_unit" label="Hodnoty jsou uvedené na" :select-options="[{ value: 'g', label: '100 g' }, { value: 'ml', label: '100 ml' }]" />
          <div class="food-fields">
            <AppField
              v-for="f in KEY_NUTRIENTS"
              :key="f.code"
              v-model="form.values[f.code]"
              :label="f.label"
              inputmode="decimal"
              :suffix="f.unit"
              :required="isRequired(f.code)"
              :error="submitted ? errors[f.code] : null"
            />
          </div>
          <details ref="extraSection" class="food-extra" @toggle="loadExtraFields">
            <summary class="text-body-sm-semibold">
              Další živiny (nepovinné)
              <AppIcon name="angle-right" :width="8" />
            </summary>
            <div class="stack-sm extra-nutrients">
              <p v-if="definitions.loading.value" class="muted text-body-xs" role="status">Načítám živiny…</p>
              <template v-else-if="definitions.error.value">
                <p class="danger-text text-body-xs" role="alert">{{ definitions.error.value }}</p>
                <AppButton variant="secondary" @click="definitions.reload">Načíst znovu</AppButton>
              </template>
              <template v-else>
                <AppField v-model="nutrientQuery" label="Hledat živinu" type="search" placeholder="Např. vitamin C, železo nebo škrob" @keydown.enter.prevent />
                <p v-if="nutrientQuery.trim() && !visibleExtraFields.length" class="muted text-body-xs">Žádná odpovídající živina.</p>
                <div v-if="visibleExtraFields.length" class="food-fields">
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
        </section>
        <div class="stack-sm">
          <AppButton block type="submit" :busy="save.state.value === 'pending'">{{ editId ? 'Uložit změny' : 'Uložit jídlo' }}</AppButton>
          <AppButton v-if="editId" variant="text" class="food-delete" @click="confirmDelete = true">Smazat potravinu</AppButton>
          <SaveStatus :state="save.state.value" :error="save.error.value" @retry="submit" />
        </div>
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
.food-editor > :deep(.page-header) {
  margin-bottom: 0;
}

.food-details {
  gap: var(--space-lg);
}

.food-kind,
.food-fields {
  display: grid;
  gap: var(--space-md);
}

.food-kind {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: var(--space-sm);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.food-kind button {
  min-height: 44px;
  border-radius: var(--radius-md);
}

.food-fields {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
  align-items: start;
}

.food-extra {
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  min-height: 44px;
  padding: var(--space-md) var(--space-lg);
  border-radius: var(--radius-md);
  cursor: pointer;
}

summary::-webkit-details-marker {
  display: none;
}

.food-extra[open] summary > :deep(.app-icon) {
  transform: rotate(90deg);
}

.extra-nutrients {
  padding: var(--space-md) var(--space-lg) var(--space-lg);
}

.food-delete {
  align-self: center;
  color: var(--color-state-danger-strong);
}

@media (prefers-reduced-motion: no-preference) {
  summary > :deep(.app-icon) {
    transition: transform 160ms ease;
  }

  .food-extra[open] .extra-nutrients {
    animation: food-nutrients-open 160ms ease-out both;
  }

  @keyframes food-nutrients-open {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
  }
}
</style>
