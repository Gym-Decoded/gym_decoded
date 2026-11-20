<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CommunityTabList from '../../components/community/CommunityTabList.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { isIsoDate } from '../../lib/dates'
import { num } from '../../lib/format'
import { useLoader } from '../../lib/mutation'
import {
  MEAL_NAMES,
  SEARCH_PAGE,
  getFrequentFoods,
  listMyFoods,
  searchFoods,
  type Food,
  type FoodKind,
  type MealType,
} from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()
const { today, userId } = useSession()

const day = computed(() => (isIsoDate(route.query.den) ? route.query.den : today()))
const meal = computed<MealType>(() => (['breakfast', 'lunch', 'dinner', 'snack'] as const).find((m) => m === route.query.cast) ?? 'snack')
const kind = ref<FoodKind>(route.query.typ === 'piti' ? 'drink' : 'food')
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')

const results = shallowRef<Food[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const hasMore = ref(false)
const searched = ref('')
let controller: AbortController | null = null
let debounce: ReturnType<typeof setTimeout> | undefined

const TABS = [
  { value: 'food' as FoodKind, label: 'Jídlo' },
  { value: 'drink' as FoodKind, label: 'Pití' },
]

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
    const rows = await searchFoods(term, kind.value, append ? results.value.length : 0, current.signal)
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

watch([query, kind], () => {
  clearTimeout(debounce)
  void router.replace({ query: { ...route.query, q: query.value || undefined, typ: kind.value === 'drink' ? 'piti' : undefined } })
  debounce = setTimeout(() => void runSearch(), 300)
})
if (query.value) void runSearch()

onBeforeUnmount(() => {
  clearTimeout(debounce)
  controller?.abort()
})

const frequent = useLoader(() => getFrequentFoods(kind.value))
const myFoods = useLoader(() => listMyFoods(userId.value!))
watch(kind, () => void frequent.reload(), { immediate: true })
void myFoods.reload()

const myFoodsOfKind = computed(() => (myFoods.data.value ?? []).filter((f) => f.kind === kind.value))

function detailLink(foodId: number, extra: Record<string, string> = {}) {
  return { path: `/zapis/potravina/${foodId}`, query: { den: day.value, cast: meal.value, ...extra } }
}

function per100(food: Food): string {
  const unit = food.base_unit
  return food.energy_kcal == null ? 'energie neuvedena' : `${num(food.energy_kcal, 0)} kcal / 100 ${unit}`
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Přidat do deníku" :back="`/denik${day === today() ? '' : `?den=${day}`}`" back-label="Deník">
      <p class="muted text-body-sm">{{ MEAL_NAMES[meal] }} · {{ day === today() ? 'dnes' : day.split('-').reverse().join('. ') }}</p>
    </PageHeader>

    <CommunityTabList v-model="kind" :tabs="TABS" label="Typ položky" />

    <div class="stack-sm">
      <label for="food-search" class="text-body-sm-semibold">{{ kind === 'drink' ? 'Hledat nápoj' : 'Hledat potravinu' }}</label>
      <input
        id="food-search"
        v-model="query"
        class="select"
        type="search"
        autocomplete="off"
        :placeholder="kind === 'drink' ? 'Např. voda, mléko, džus' : 'Např. jogurt, chléb, kuřecí'"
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
        empty-text="Zkus jiný název nebo si vytvoř vlastní potravinu."
        loading-text="Hledám…"
        @retry="runSearch()"
      >
        <template #empty>
          <AppButton variant="secondary" :to="`/zapis/vlastni-potravina?den=${day}&cast=${meal}&nazev=${encodeURIComponent(query.trim())}`">Vytvořit vlastní potravinu</AppButton>
        </template>
        <ul class="list-reset">
          <li v-for="food in results" :key="food.id" class="list-row">
            <RouterLink :to="detailLink(food.id)" class="food-result">
              <span class="text-body-sm-semibold">{{ food.name }}</span>
              <span class="muted text-body-xs">
                {{ [food.brand, food.quantity_text].filter(Boolean).join(' · ') }}
                <template v-if="food.source === 'user'"> · vlastní</template>
              </span>
            </RouterLink>
            <span class="text-body-xs muted">{{ per100(food) }}</span>
          </li>
        </ul>
        <AppButton v-if="hasMore" variant="secondary" :busy="loading" @click="runSearch(true)">Načíst další</AppButton>
      </PageState>
    </section>

    <template v-else>
      <section class="card" aria-labelledby="frequent-title">
        <h2 id="frequent-title" class="text-body-md-semibold">Často zapisované</h2>
        <PageState :loading="frequent.loading.value" :error="frequent.error.value" :empty="!frequent.data.value?.length" empty-title="Zatím žádné časté položky" empty-text="Zobrazí se tu, co zapisuješ nejčastěji." @retry="frequent.reload">
          <ul class="list-reset">
            <li v-for="f in frequent.data.value" :key="f.food_id" class="list-row">
              <RouterLink
                :to="detailLink(f.food_id, { mnozstvi: String(f.last_quantity), porce: String(f.last_servings), ...(f.last_portion_id ? { porceId: String(f.last_portion_id) } : {}) })"
                class="food-result"
              >
                <span class="text-body-sm-semibold">{{ f.name }}</span>
                <span class="muted text-body-xs">Naposledy {{ f.last_portion_label ?? `${num(f.last_quantity)} ${f.base_unit}` }} · {{ f.times_logged }}×</span>
              </RouterLink>
              <span class="text-body-xs muted">{{ num(f.last_energy_kcal, 0) }} kcal</span>
            </li>
          </ul>
        </PageState>
      </section>

      <section class="card" aria-labelledby="my-foods-title">
        <div class="row-between">
          <h2 id="my-foods-title" class="text-body-md-semibold">Moje potraviny</h2>
          <AppButton variant="text" :to="`/zapis/vlastni-potravina?den=${day}&cast=${meal}`">+ Vytvořit</AppButton>
        </div>
        <PageState :loading="myFoods.loading.value" :error="myFoods.error.value" :empty="!myFoodsOfKind.length" empty-title="Žádné vlastní potraviny" @retry="myFoods.reload">
          <ul class="list-reset">
            <li v-for="food in myFoodsOfKind" :key="food.id" class="list-row">
              <RouterLink :to="detailLink(food.id)">{{ food.name }}</RouterLink>
              <RouterLink :to="`/zapis/vlastni-potravina/${food.id}`" class="text-body-xs">Upravit</RouterLink>
            </li>
          </ul>
        </PageState>
      </section>

      <div class="row">
        <AppButton variant="secondary" :to="`/zapis/kod?den=${day}&cast=${meal}`">Naskenovat čárový kód</AppButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.food-result {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.food-result:hover span:first-child,
.food-result:focus-visible span:first-child {
  text-decoration: underline;
}
</style>
