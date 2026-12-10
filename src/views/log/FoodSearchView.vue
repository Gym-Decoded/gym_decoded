<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { formatDate } from '../../lib/dates'
import { MEAL_LABELS } from '../../lib/nutrition'
import { diaryRoute, logRoute, useLoggingContext } from '../../lib/logging-route'
import { num, parseDecimal } from '../../lib/format'
import { useLoader, useMutation } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import {
  SEARCH_PAGE,
  getFrequentFoods,
  getFoodImages,
  logFoodBatch,
  searchFoods,
  type BatchFoodInput,
  type Food,
} from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()
const { today, userId } = useSession()

const { day, meal: requestedMeal } = useLoggingContext()
const meal = computed(() => requestedMeal.value ?? 'snack')
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')

interface SelectedFood {
  id: number
  name: string
  unit: 'g' | 'ml'
  quantity: string
  servings: string
}

const batchMode = ref(false)
const reviewOpen = ref(false)
const selection = ref<SelectedFood[]>([])
const selectedIds = computed(() => new Set(selection.value.map((food) => food.id)))
const batchSave = useMutation(logFoodBatch, 'Vybrané potraviny se nepodařilo zapsat.')
const batchBusy = computed(() => batchSave.state.value === 'pending')

function toggleFood(id: number, name: string, unit: 'g' | 'ml', quantity = 100, servings = 1) {
  if (!batchMode.value || batchBusy.value) return
  if (selectedIds.value.has(id)) selection.value = selection.value.filter((food) => food.id !== id)
  else selection.value.push({ id, name, unit, quantity: String(quantity).replace('.', ','), servings: String(servings).replace('.', ',') })
}

const batchItems = computed<BatchFoodInput[] | null>(() => {
  const items: BatchFoodInput[] = []
  for (const food of selection.value) {
    const quantity = parseDecimal(food.quantity)
    const servings = parseDecimal(food.servings)
    if (quantity == null || quantity < 0.01 || quantity > 100000 || servings == null || servings < 0.01 || servings > 1000) return null
    items.push({ foodId: food.id, quantity, servings })
  }
  return items
})

async function submitBatch() {
  if (batchBusy.value || !batchItems.value?.length) return
  const targetDay = day.value
  const owner = userId.value
  const ids = await batchSave.run(targetDay, meal.value, batchItems.value)
  if (!ids || owner !== userId.value) return
  reviewOpen.value = false
  showNotification({ tone: 'success', title: 'Potraviny zapsány' })
  await router.push(diaryRoute(targetDay, today()))
}

const results = shallowRef<Food[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const hasMore = ref(false)
const searched = ref('')
let controller: AbortController | null = null
let debounce: ReturnType<typeof setTimeout> | undefined

async function runSearch(append = false) {
  const term = query.value.trim()
  controller?.abort()
  if (term.length < 2) {
    results.value = []
    searched.value = ''
    loading.value = false
    error.value = null
    return
  }
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = null
  try {
    const rows = await searchFoods(term, null, append ? results.value.length : 0, current.signal)
    if (current.signal.aborted) return
    results.value = append ? [...results.value, ...rows] : rows
    hasMore.value = rows.length === SEARCH_PAGE
    searched.value = term
  } catch (e) {
    if (current.signal.aborted) return
    error.value = errorMessage(e, 'Vyhledávání se nepovedlo.')
  } finally {
    if (controller === current) loading.value = false
  }
}

watch(query, () => {
  clearTimeout(debounce)
  void router.replace({ query: { ...route.query, q: query.value || undefined } })
  debounce = setTimeout(() => void runSearch(), 300)
})
if (query.value) void runSearch()

onBeforeUnmount(() => {
  clearTimeout(debounce)
  controller?.abort()
})

// Food and drinks are searched and listed together.
const frequent = useLoader(() => getFrequentFoods(null))
const frequentImages = useLoader(() => getFoodImages(frequent.data.value?.map((food) => food.food_id) ?? []))
watch(frequent.data, () => void frequentImages.reload())
void frequent.reload()

function detailLink(foodId: number, extra: Record<string, string | undefined> = {}) {
  return logRoute(`/zapis/potravina/${foodId}`, day.value, meal.value, extra)
}

function per100(food: Food): string {
  const unit = food.base_unit
  return food.energy_kcal == null ? 'energie neuvedena' : `${num(food.energy_kcal, 0)} kcal / 100 ${unit}`
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Přidat do deníku" :back="diaryRoute(day, today())" back-label="Deník">
      <p class="muted text-body-sm">{{ MEAL_LABELS[meal] }} · {{ day === today() ? 'dnes' : formatDate(day) }}</p>
    </PageHeader>

    <div class="form-actions">
      <AppButton variant="secondary" :to="logRoute('/zapis/moje-jidla', day, meal)">Moje jídla</AppButton>
      <AppButton variant="secondary" :to="logRoute('/zapis/recepty', day, meal)">Recepty</AppButton>
      <AppButton variant="secondary" :to="logRoute('/zapis/kalorie', day, meal)">Přidat kalorie</AppButton>
      <AppButton variant="secondary" :aria-pressed="batchMode" @click="batchMode = !batchMode">Vybrat více</AppButton>
      <AppButton v-if="batchMode && selection.length" :disabled="batchBusy" @click="reviewOpen = true">Zkontrolovat výběr ({{ selection.length }})</AppButton>
    </div>
    <p v-if="batchMode" class="muted text-body-sm" role="status">{{ selection.length ? `Vybráno: ${selection.length}` : 'Vyber potraviny, které chceš zapsat najednou.' }}</p>

    <div class="stack-sm">
      <label for="food-search" class="text-body-sm-semibold">Hledat jídlo nebo pití</label>
      <input
        id="food-search"
        v-model="query"
        class="select"
        type="search"
        autocomplete="off"
        placeholder="Např. jogurt, voda, kuřecí, džus"
        aria-describedby="food-search-hint"
      />
      <p id="food-search-hint" class="muted text-body-xs">Hledá v názvu i značce, nezáleží na diakritice. Alespoň 2 znaky.</p>
    </div>

    <section v-if="query.trim().length >= 2" aria-live="polite" aria-labelledby="results-title" class="card">
      <h2 id="results-title" class="text-body-md-semibold">Výsledky</h2>
      <PageState
        :loading="loading && !results.length"
        :error="error"
        :empty="!loading && searched === query.trim() && !results.length"
        empty-title="Nic jsme nenašli"
        empty-text="Zkus jiný název nebo přidej nové jídlo v sekci Moje jídla."
        loading-text="Hledám…"
        @retry="runSearch()"
      >
        <template #empty>
          <AppButton variant="secondary" :to="logRoute('/zapis/moje-jidla', day, meal, { nazev: query.trim() })">Otevřít Moje jídla</AppButton>
        </template>
        <ul class="list-reset">
          <li v-for="food in results" :key="food.id" class="list-row">
            <component :is="batchMode ? 'button' : RouterLink" :type="batchMode ? 'button' : undefined"
              :to="batchMode ? undefined : detailLink(food.id)" :aria-pressed="batchMode ? selectedIds.has(food.id) : undefined"
              class="food-result" :class="{ 'food-result--select': batchMode }" @click="toggleFood(food.id, food.name, food.base_unit)">
              <AppIcon v-if="batchMode" :name="selectedIds.has(food.id) ? 'check-sm' : 'plus-16'" :width="16" />
              <FoodImage :src="food.image_url" :size="48" />
              <span class="food-result__text">
                <span class="food-result__name text-body-sm-semibold">{{ food.name }}</span>
                <span class="muted text-body-xs">
                  {{ [food.brand, food.quantity_text].filter(Boolean).join(' · ') }}
                  <template v-if="food.source === 'user'"> · vlastní</template>
                </span>
              </span>
            </component>
            <span class="text-body-xs muted">{{ per100(food) }}</span>
          </li>
        </ul>
        <FoodImageCredit v-if="results.some((food) => food.image_url)" />
        <AppButton v-if="hasMore" variant="secondary" :busy="loading" @click="runSearch(true)">Načíst další</AppButton>
      </PageState>
    </section>

    <template v-else>
      <section class="card" aria-labelledby="frequent-title">
        <h2 id="frequent-title" class="text-body-md-semibold">Často zapisované</h2>
        <PageState :loading="frequent.loading.value" :error="frequent.error.value" :empty="!frequent.data.value?.length" empty-title="Zatím žádné časté položky" empty-text="Zobrazí se tu, co zapisuješ nejčastěji." @retry="frequent.reload">
          <ul class="list-reset">
            <li v-for="f in frequent.data.value" :key="f.food_id" class="list-row">
              <component
                :is="batchMode ? 'button' : RouterLink" :type="batchMode ? 'button' : undefined"
                :to="batchMode ? undefined : detailLink(f.food_id, { mnozstvi: String(f.last_quantity), porce: String(f.last_servings), porceId: f.last_portion_id ? String(f.last_portion_id) : undefined })"
                :aria-pressed="batchMode ? selectedIds.has(f.food_id) : undefined"
                class="food-result"
                :class="{ 'food-result--select': batchMode }"
                @click="toggleFood(f.food_id, f.name, f.base_unit, f.last_quantity, f.last_servings)"
              >
                <AppIcon v-if="batchMode" :name="selectedIds.has(f.food_id) ? 'check-sm' : 'plus-16'" :width="16" />
                <FoodImage :src="frequentImages.data.value?.get(f.food_id)" :size="48" />
                <span class="food-result__text">
                  <span class="food-result__name text-body-sm-semibold">{{ f.name }}</span>
                  <span class="muted text-body-xs">Naposledy {{ f.last_portion_label ?? `${num(f.last_quantity)} ${f.base_unit}` }} · {{ f.times_logged }}×</span>
                </span>
              </component>
              <span class="text-body-xs muted">{{ num(f.last_energy_kcal, 0) }} kcal</span>
            </li>
          </ul>
        </PageState>
      </section>

      <FoodImageCredit v-if="frequentImages.data.value?.size" />

      <div class="row">
        <AppButton variant="secondary" :to="logRoute('/zapis/kod', day, meal)">Naskenovat čárový kód</AppButton>
      </div>
    </template>

    <AppDialog v-model:open="reviewOpen" title="Vybrané potraviny" :description="`${MEAL_LABELS[meal]} · ${formatDate(day)}`" size="md">
      <form class="stack" novalidate @submit.prevent="submitBatch">
        <fieldset v-for="food in selection" :key="food.id" class="batch-food stack-sm" :disabled="batchBusy">
          <legend class="text-body-sm-semibold">{{ food.name }}</legend>
          <div class="grid-2">
            <AppField v-model="food.quantity" label="Množství jedné porce" inputmode="decimal" :suffix="food.unit" />
            <AppField v-model="food.servings" label="Počet porcí" inputmode="decimal" />
          </div>
          <AppButton variant="text" :aria-label="`Odebrat ${food.name}`" @click="toggleFood(food.id, food.name, food.unit)">Odebrat</AppButton>
        </fieldset>
        <p v-if="!selection.length" class="muted text-body-sm">Ve výběru nejsou žádné potraviny.</p>
        <p v-if="!batchItems" role="alert" class="danger-text text-body-sm">Zadej množství od 0,01 do 100 000 a počet porcí od 0,01 do 1 000.</p>
        <p v-if="batchSave.error.value" role="alert" class="danger-text text-body-sm">{{ batchSave.error.value }}</p>
        <div class="form-actions">
          <AppButton variant="secondary" :disabled="batchBusy" @click="reviewOpen = false">Pokračovat ve výběru</AppButton>
          <AppButton type="submit" :busy="batchBusy" :disabled="!batchItems?.length">Zapsat vybrané</AppButton>
        </div>
      </form>
    </AppDialog>
  </div>
</template>

<style scoped>
.food-result {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.food-result__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.food-result--select {
  flex: 1;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: start;
  cursor: pointer;
}

.food-result--select[aria-pressed='true'] {
  color: var(--color-primary-900);
}

.batch-food {
  min-width: 0;
  padding: var(--space-sm) 0;
  border: 0;
}

.batch-food legend {
  overflow-wrap: anywhere;
}

.food-result:hover .food-result__name,
.food-result:focus-visible .food-result__name {
  text-decoration: underline;
}
</style>
