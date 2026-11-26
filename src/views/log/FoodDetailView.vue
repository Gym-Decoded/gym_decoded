<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LoggingMealPicker from '../../components/logging/LoggingMealPicker.vue'
import type { LoggingMeal } from '../../components/logging/logging'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import { useSession } from '../../lib/session'
import { useLoader, useMutation } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { addDays, formatDate, isIsoDate } from '../../lib/dates'
import { num, nutrientAmount, parseDecimal } from '../../lib/format'
import { getFood, getNutrients, logFood, type MealType } from '../../lib/api/diary'
import { getCurrentTarget } from '../../lib/api/settings'

const route = useRoute()
const router = useRouter()
const { today, userId } = useSession()

const foodId = computed(() => Number(route.params.id))
const scannedCode = computed(() => typeof route.query.kod === 'string' && /^\d{6,14}$/.test(route.query.kod) ? route.query.kod : null)
const day = ref(isIsoDate(route.query.den) ? route.query.den : today())
const meal = ref<LoggingMeal | null>((['breakfast', 'lunch', 'dinner', 'snack'] as const).find((m) => m === route.query.cast) ?? null)
const extraDays = ref(0)

const food = useLoader(() => getFood(foodId.value))
const nutrients = useLoader(getNutrients)
const target = useLoader(() => getCurrentTarget(day.value))
void food.reload()
void nutrients.reload()
watch(day, () => void target.reload(), { immediate: true })

const portionChoice = ref<string>('custom')
const customQuantity = ref('100')
const servings = ref(typeof route.query.porce === 'string' ? route.query.porce.replace('.', ',') : '1')

watch(
  () => food.data.value,
  (f) => {
    if (!f) return
    const presetPortion = typeof route.query.porceId === 'string' ? f.food_portions.find((p) => String(p.id) === route.query.porceId) : null
    const preset = parseDecimal(typeof route.query.mnozstvi === 'string' ? route.query.mnozstvi : null)
    const def = f.food_portions.find((p) => p.is_default)
    if (presetPortion && (!preset || preset === presetPortion.quantity)) portionChoice.value = String(presetPortion.id)
    else if (preset) {
      portionChoice.value = 'custom'
      customQuantity.value = String(preset).replace('.', ',')
    } else if (def) portionChoice.value = String(def.id)
  },
)

const portions = computed(() => [...(food.data.value?.food_portions ?? [])].sort((a, b) => a.sort - b.sort || a.quantity - b.quantity))
const selectedPortion = computed(() => portions.value.find((p) => String(p.id) === portionChoice.value) ?? null)
const quantity = computed(() => (selectedPortion.value ? selectedPortion.value.quantity : parseDecimal(customQuantity.value)))
const servingsValue = computed(() => parseDecimal(servings.value))
const amount = computed(() => (quantity.value && servingsValue.value ? quantity.value * servingsValue.value : null))
const unit = computed(() => food.data.value?.base_unit ?? 'g')

const quantityError = computed(() => {
  if (selectedPortion.value) return null
  const q = quantity.value
  return q == null || q <= 0 || q > 100000 ? `Zadej množství v ${unit.value} (např. 125 nebo 12,5).` : null
})
const servingsError = computed(() => {
  const s = servingsValue.value
  return s == null || s <= 0 || s > 1000 ? 'Počet porcí musí být kladné číslo.' : null
})

const days = computed(() => Array.from({ length: extraDays.value + 1 }, (_, i) => addDays(day.value, i)))

interface NutrientRow {
  code: string
  name: string
  unit: string
  depth: number
  value: number | null
  per100: number | null
  percent: number | null
}

const TARGET_KEYS: Record<string, keyof NonNullable<typeof target.data.value>> = {
  'energy-kcal': 'energy_kcal',
  proteins: 'protein_g',
  carbohydrates: 'carbs_g',
  fat: 'fat_g',
  sugars: 'sugars_g',
  fiber: 'fiber_g',
  'saturated-fat': 'saturated_fat_g',
  salt: 'salt_g',
}

const nutrientRows = computed<NutrientRow[]>(() => {
  const per100 = (food.data.value?.nutrients ?? {}) as Record<string, number>
  const defs = nutrients.data.value ?? []
  const a = amount.value
  return defs
    .filter((d) => d.code in per100 || Object.hasOwn(TARGET_KEYS, d.code))
    .map((d) => {
      const base = typeof per100[d.code] === 'number' ? per100[d.code]! : null
      const value = base != null && a != null ? (base * a) / 100 : null
      const targetKey = TARGET_KEYS[d.code]
      const goal = targetKey && target.data.value ? Number(target.data.value[targetKey] ?? 0) : 0
      return {
        code: d.code,
        name: d.name_cs,
        unit: d.unit,
        depth: d.parent_code ? 1 : 0,
        value,
        per100: base,
        percent: value != null && goal > 0 ? Math.round((value / goal) * 100) : null,
      }
    })
})

const save = useMutation((requestId: string) =>
  logFood(requestId, {
    foodId: foodId.value,
    meal: meal.value as MealType,
    quantity: quantity.value!,
    servings: servingsValue.value!,
    portionId: selectedPortion.value?.id ?? null,
    days: days.value,
  }),
)

const mealError = ref(false)

async function submit() {
  mealError.value = !meal.value
  if (mealError.value || quantityError.value || servingsError.value) return
  const id = userId.value
  const name = food.data.value?.name
  const result = await save.run()
  if (!result || userId.value !== id) return
  showNotification({ tone: 'success', title: 'Jídlo zapsáno', detail: name })
  await router.push({ path: '/denik', query: day.value === today() ? {} : { den: day.value } })
}

const offUrl = computed(() => {
  const item = food.data.value
  if (!item?.source_ref || item.source === 'user') return null
  const code = item.source === 'off' ? item.source_ref : item.source_ref.match(/^off:(\d+)$/)?.[1]
  return code ? `https://world.openfoodfacts.org/product/${encodeURIComponent(code)}` : null
})

const isCiqual = computed(() => food.data.value?.source === 'system' && food.data.value.source_ref?.startsWith('ciqual:'))
const isBls = computed(() => food.data.value?.source === 'system' && food.data.value.source_ref?.startsWith('bls4:'))
const isRegional = computed(() => food.data.value?.source === 'system' && food.data.value.source_ref?.startsWith('regional:'))
const commonsPhoto = computed(() => {
  const url = food.data.value?.image_url
  const file = url?.match(/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/\w{2}\/([^/?#]+)/)?.[1]
  return file ? `https://commons.wikimedia.org/wiki/File:${file}` : null
})
</script>

<template>
  <div class="stack">
    <PageState :loading="food.loading.value" :error="food.error.value" :empty="!food.loading.value && !food.error.value && !food.data.value" empty-title="Potravina nebyla nalezena" @retry="food.reload">
      <template v-if="food.data.value">
        <PageHeader :title="food.data.value.name" :back="`/zapis/jidlo?den=${day}&cast=${meal ?? 'snack'}`" back-label="Hledání">
          <template #leading>
            <FoodImage :src="food.data.value.image_url" :alt="`Fotografie: ${food.data.value.name}`" :size="88" />
          </template>
          <p class="muted text-body-sm">
            {{ [food.data.value.brand, food.data.value.quantity_text].filter(Boolean).join(' · ') }}
            <template v-if="food.data.value.kind === 'drink'"> · nápoj</template>
          </p>
        </PageHeader>

        <AppButton
          v-if="scannedCode"
          variant="secondary"
          :to="`/zapis/kod?den=${day}&cast=${meal ?? 'snack'}&kod=${scannedCode}`"
        >
          Další shody čárového kódu
        </AppButton>
        <form class="grid-2" novalidate @submit.prevent="submit">
          <section class="card" aria-labelledby="portion-title">
            <h2 id="portion-title" class="text-body-md-semibold">Množství</h2>
            <fieldset class="stack-sm portion-list">
              <legend class="visually-hidden">Porce</legend>
              <label v-for="p in portions" :key="p.id" class="row text-body-sm">
                <input v-model="portionChoice" type="radio" name="portion" :value="String(p.id)" />
                <span>{{ p.label }}</span>
              </label>
              <label class="row text-body-sm">
                <input v-model="portionChoice" type="radio" name="portion" value="custom" />
                <span>Vlastní množství v {{ unit }}</span>
              </label>
            </fieldset>
            <AppField v-if="portionChoice === 'custom'" v-model="customQuantity" :label="`Množství (${unit})`" inputmode="decimal" :suffix="unit" :error="quantityError" />
            <AppField v-model="servings" label="Počet porcí" inputmode="decimal" :error="servingsError" />
            <p class="text-body-sm-semibold">Celkem {{ amount != null ? `${num(amount)} ${unit}` : '—' }}</p>
            <p v-if="isCiqual" class="muted text-body-xs">Zadej hmotnost jedlé části v gramech. Přednastavené velikosti porcí jsou orientační.</p>
            <p v-else class="muted text-body-xs">Gramy a mililitry se nepřevádějí, množství se zadává v základní jednotce produktu.</p>
          </section>

          <section class="card" aria-labelledby="when-title">
            <h2 id="when-title" class="text-body-md-semibold">Kdy</h2>
            <LoggingMealPicker v-model="meal" label="Část dne" empty-hint="Vyber část dne" selected-hint="" />
            <p v-if="mealError" class="danger-text text-body-xs" role="alert">Vyber část dne.</p>
            <AppField v-model="day" label="Datum" type="date" />
            <label class="stack-sm text-body-sm">
              <span class="text-body-sm-semibold">Zapsat i na další dny</span>
              <select v-model.number="extraDays" class="select">
                <option :value="0">Jen tento den</option>
                <option v-for="n in 6" :key="n" :value="n">+ {{ n }} {{ n === 1 ? 'den' : n < 5 ? 'dny' : 'dní' }} (do {{ formatDate(addDays(day, n)) }})</option>
              </select>
            </label>
            <AppButton type="submit" block :busy="save.state.value === 'pending'">Přidat do deníku</AppButton>
            <SaveStatus :state="save.state.value" :error="save.error.value" @retry="submit" />
          </section>
        </form>

        <section class="card" aria-labelledby="nutrition-title">
          <h2 id="nutrition-title" class="text-body-md-semibold">Nutriční hodnoty</h2>
          <table class="data-table text-body-sm">
            <thead>
              <tr>
                <th scope="col">Živina</th>
                <th scope="col">100 {{ unit }}</th>
                <th scope="col">Porce</th>
                <th scope="col">% cíle</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in nutrientRows" :key="row.code">
                <th scope="row" :style="{ paddingLeft: row.depth ? '20px' : undefined, fontWeight: row.depth ? 400 : 600 }">{{ row.name }}</th>
                <td>{{ row.per100 != null ? nutrientAmount(row.per100, row.unit) : 'neuvedeno' }}</td>
                <td>{{ row.value != null ? nutrientAmount(row.value, row.unit) : 'neuvedeno' }}</td>
                <td>{{ row.percent != null ? `${row.percent} %` : '—' }}</td>
              </tr>
            </tbody>
          </table>
          <p class="muted text-body-xs">
            <template v-if="offUrl">
              Zdroj: <a :href="offUrl" target="_blank" rel="noopener">Open Food Facts</a>, databáze pod licencí
              <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>. Hodnoty uvádí výrobce či komunita a nemusí být přesné.
              <template v-if="food.data.value.image_url">
                Fotografie · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>.
              </template>
            </template>
            <template v-else-if="isCiqual">
              Referenční hodnoty na 100 g jedlé části.
              <a href="https://doi.org/10.5281/zenodo.17550133" target="_blank" rel="noopener">Anses. 2025. Ciqual French food composition table.</a>
              <a href="https://ciqual.anses.fr/cms/en/node/22" target="_blank" rel="noopener">Licence Ouverte 2.0</a>.
            </template>
            <template v-else-if="isBls || isRegional">
              {{ isRegional ? 'Orientační hodnoty podle modelového domácího receptu. Suroviny a výtěžnost se mohou lišit.' : 'Referenční hodnoty na 100 g jedlé části. Názvy byly přeloženy do češtiny.' }}
              <a href="https://doi.org/10.25826/Data20251217-134202-0" target="_blank" rel="noopener">Max Rubner-Institut (2025), BLS 4.0</a> ·
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.
            </template>
            <template v-else-if="food.data.value.source === 'user'">Vlastní potravina – hodnoty jsi zadal(a) ty.</template>
            <template v-else>Údaje Gym Decoded.</template>
            <template v-if="commonsPhoto">
              <a :href="commonsPhoto" target="_blank" rel="noopener">Fotografie, autor a licence na Wikimedia Commons</a>.
            </template>
          </p>
        </section>
      </template>
    </PageState>
  </div>
</template>

<style scoped>
.portion-list {
  margin: 0;
  padding: 0;
  border: 0;
}

.portion-list label {
  min-height: 40px;
}
</style>
