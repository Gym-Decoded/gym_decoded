<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import { getFoodImages, searchFoods } from '../../lib/api/diary'
import { deleteRecipe, getRecipe, saveRecipe, type RecipeFood } from '../../lib/api/recipes'
import { num } from '../../lib/format'
import { logRoute, useLoggingContext } from '../../lib/logging-route'
import { useAction, useLoader, useMutation } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { QUICK_NUTRIENT_FIELDS } from '../../lib/nutrition'
import { matchRecipeIngredients } from '../../lib/recipe-ingredient-matching'
import { fetchRecipePage, parseRecipePage, readRecipeFile, recipePageUrl } from '../../lib/recipe-page'
import { prepareRecipePhoto } from '../../lib/recipe-photo'
import { MAX_RECIPE_INGREDIENTS, numericNutrients, recipeAmount, recipeNutrients, type ImportedRecipe, type RecipeIngredient } from '../../lib/recipes'
import { useSession } from '../../lib/session'

interface DraftIngredient {
  key: number
  food: Omit<RecipeFood, 'nutrients'> & { nutrients: Record<string, number> } | null
  quantity: string
  sourceText?: string
  sourceUnit?: 'g' | 'ml'
  sourceQuantity?: string
  query?: string
}

const route = useRoute()
const router = useRouter()
const { userId } = useSession()
const { day, meal } = useLoggingContext()
const back = computed(() => logRoute('/zapis/recepty', day.value, meal.value))
const id = computed(() => typeof route.params.id === 'string' ? Number(route.params.id) : null)
const showImport = computed(() => id.value === null && route.query.import === '1')
const name = ref('')
const servings = ref('1')
const instructions = ref('')
const sourceUrl = ref<string | null>(null)
const photo = ref<string | null>(null)
const photoInput = useTemplateRef<HTMLInputElement>('photoInput')
const photoError = ref('')
const preparingPhoto = ref(false)
let photoSelection = 0
const draft = ref<DraftIngredient[]>([])
let nextKey = 0

const query = ref('')
const addingIngredient = ref(false)
const activeKey = ref<number | null>(null)
const activeIngredient = computed(() => draft.value.find((row) => row.key === activeKey.value))
const searchRoot = useTemplateRef('searchRoot')
const matches = shallowRef<RecipeFood[]>([])
const searching = ref(false)
const searchError = ref(false)
const searchAttempt = ref(0)
const confirmDelete = ref(false)

const data = useLoader(() => id.value === null ? Promise.resolve(null) : getRecipe(id.value))
const savedIngredients = computed(() => (data.data.value?.ingredients ?? []) as unknown as RecipeIngredient[])
const ingredientImages = useLoader(() => getFoodImages(savedIngredients.value.map((item) => item.food_id)))
watch(savedIngredients, () => void ingredientImages.reload())

function ingredientImage(food: DraftIngredient['food']) {
  return food && (food.image_url ?? ingredientImages.data.value?.get(food.id))
}

watch([id, showImport], () => {
  photoSelection++
  photoError.value = ''
  preparingPhoto.value = false
  void data.reload()
}, { immediate: true })

watch([data.data, data.loading], ([saved, loading]) => {
  if (loading || data.error.value) return
  query.value = ''
  activeKey.value = null
  addingIngredient.value = false
  name.value = saved?.name ?? ''
  servings.value = String(saved?.servings ?? 1)
  sourceUrl.value = saved?.source_url ?? null
  photo.value = saved?.photo_data ?? null
  instructions.value = saved?.instructions ?? ''
  draft.value = savedIngredients.value.map((item) => ({
    key: ++nextKey,
    food: { id: item.food_id, name: item.name, base_unit: item.unit, nutrients: item.nutrients, brand: null, image_url: null },
    quantity: String(item.quantity).replace('.', ','),
  }))
})

async function selectPhoto(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value) return

  const selection = ++photoSelection
  photoError.value = ''
  preparingPhoto.value = true
  try {
    const prepared = await prepareRecipePhoto(file)
    if (selection === photoSelection) photo.value = prepared
  } catch {
    if (selection === photoSelection) photoError.value = 'Fotku se nepodařilo načíst. Zkus obrázek ve formátu JPG, PNG nebo WebP.'
  } finally {
    if (selection === photoSelection) preparingPhoto.value = false
  }
}

function removePhoto() {
  photo.value = null
  photoError.value = ''
}

watch([query, searchAttempt], ([value], _, cleanup) => {
  matches.value = []
  searchError.value = false
  const term = value.trim()
  searching.value = term.length >= 2
  if (!searching.value) return
  const request = new AbortController()
  const timer = setTimeout(async () => {
    try {
      const results = await searchFoods(term, null, 0, request.signal)
      if (!request.signal.aborted) matches.value = results.filter((food) => Object.hasOwn(numericNutrients(food.nutrients), 'energy-kcal'))
    } catch {
      if (!request.signal.aborted) searchError.value = true
    } finally {
      if (!request.signal.aborted) searching.value = false
    }
  }, 250)
  cleanup(() => { clearTimeout(timer); request.abort() })
})

async function chooseIngredient(row: DraftIngredient) {
  activeKey.value = row.key
  query.value = row.query ?? row.food?.name ?? ''
  await nextTick()
  searchRoot.value?.querySelector('input')?.focus()
}

async function addIngredient() {
  addingIngredient.value = true
  await nextTick()
  searchRoot.value?.querySelector('input')?.focus()
}

function cancelSelection() {
  activeKey.value = null
  addingIngredient.value = false
  query.value = ''
}

function selectFood(food: RecipeFood) {
  const snapshot = { ...food, nutrients: numericNutrients(food.nutrients) }
  const row = activeIngredient.value
  if (row) {
    const unit = row.food?.base_unit ?? row.sourceUnit
    if (unit && unit !== food.base_unit) row.quantity = row.sourceUnit === food.base_unit ? row.sourceQuantity ?? '' : ''
    row.food = snapshot
  } else if (draft.value.length < MAX_RECIPE_INGREDIENTS) {
    draft.value.push({ key: ++nextKey, food: snapshot, quantity: '100' })
  }
  cancelSelection()
}

function removeIngredient(key: number) {
  if (activeKey.value === key) cancelSelection()
  draft.value = draft.value.filter((row) => row.key !== key)
}

const url = ref('')
const recipeHtml = ref('')
const recipeFile = useTemplateRef<HTMLInputElement>('recipeFile')
const pastedIngredients = ref('')
const pastedLines = computed(() => pastedIngredients.value.split(/\r?\n/)
  .map((line) => line.trim().replace(/^(?:[•●▪]\s*|[-*]\s+)/u, '').trim().slice(0, 300))
  .filter(Boolean))
const pasteLimit = computed(() => MAX_RECIPE_INGREDIENTS - draft.value.length)
const recipeLink = computed(() => recipePageUrl(url.value)?.href)
let importRequest: AbortController | undefined
watch([id, showImport], () => importRequest?.abort())
onScopeDispose(() => importRequest?.abort())

function importedRow({ food, query, quantity, sourceText, unit }: Awaited<ReturnType<typeof matchRecipeIngredients>>[number]): DraftIngredient {
  return {
    key: ++nextKey,
    food: food && { ...food, nutrients: numericNutrients(food.nutrients) },
    quantity: food && food.base_unit !== unit ? '' : quantity,
    query, sourceText, sourceUnit: unit, sourceQuantity: quantity,
  }
}

const paster = useAction(async (lines: string[]) => {
  const request = importRequest = new AbortController()
  const matched = await matchRecipeIngredients(lines, request.signal)
  if (request.signal.aborted) return
  if (!draft.value.length && recipeLink.value) sourceUrl.value = recipeLink.value
  draft.value.push(...matched.map(importedRow))
  pastedIngredients.value = ''
  importer.error.value = null
  cancelSelection()
}, 'Suroviny ze seznamu se nepodařilo přidat.')

function addPastedIngredients() {
  if (busy.value || !pastedLines.value.length || pastedLines.value.length > pasteLimit.value) return
  void paster.run(pastedLines.value)
}

async function fillImportedRecipe(page: ImportedRecipe, signal: AbortSignal) {
  if (signal.aborted) return
  const matched = await matchRecipeIngredients(page.ingredients, signal)
  if (signal.aborted) return
  name.value = page.name
  servings.value = page.servings === null ? '' : String(page.servings)
  sourceUrl.value = page.sourceUrl
  instructions.value = page.instructions
  draft.value = matched.map(importedRow)
  recipeHtml.value = ''
  pastedIngredients.value = ''
  cancelSelection()
}

const importer = useAction(async () => {
  const { signal } = importRequest = new AbortController()
  await fillImportedRecipe(await fetchRecipePage(url.value, signal), signal)
  htmlImporter.error.value = null
}, 'Import receptu se nepodařil. Zkus vložit nebo nahrát jeho HTML.')

const htmlImporter = useAction(async (input: string | File) => {
  const { signal } = importRequest = new AbortController()
  const page = typeof input === 'string' ? parseRecipePage(input) : await readRecipeFile(input)
  await fillImportedRecipe(page, signal)
  importer.error.value = null
}, 'Recept se z HTML nepodařilo načíst.')

function importRecipeFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file && !busy.value) void htmlImporter.run(file)
}

function importPastedLink(event: ClipboardEvent) {
  if (busy.value || draft.value.length) return
  const link = event.clipboardData?.getData('text/plain').trim()
  if (!link || !recipePageUrl(link)) return
  event.preventDefault()
  url.value = link
  void importer.run()
}

function ingredientIssue(row: DraftIngredient) {
  if (!row.sourceText) return ''
  if (!row.food) return 'Přiřaď potravinu z katalogu.'
  return recipeAmount(row.quantity, 100000) === null ? `Doplň množství v ${row.food.base_unit}.` : ''
}

const needsReview = computed(() => draft.value.some(ingredientIssue))
const servingCount = computed(() => {
  const value = Number(servings.value)
  return /^\d+$/.test(servings.value.trim()) && value >= 1 && value <= 1000 ? value : null
})
const ingredients = computed<RecipeIngredient[]>(() => draft.value.flatMap(({ food, quantity }) => {
  const amount = recipeAmount(quantity, 100000)
  if (!food || amount === null) return []
  return [{ food_id: food.id, name: food.name, unit: food.base_unit, quantity: amount, nutrients: food.nutrients }]
}))
const ready = computed(() => ingredients.value.length > 0 && ingredients.value.length === draft.value.length && servingCount.value !== null)
const nutrients = computed(() => ready.value ? recipeNutrients(ingredients.value, servingCount.value!) : {})
const writer = useMutation(saveRecipe, 'Recept se nepodařilo uložit. Údaje zůstaly ve formuláři.')
const remover = useAction(async () => {
  if (id.value === null) return
  await deleteRecipe(id.value)
  confirmDelete.value = false
  showNotification({ tone: 'success', title: 'Recept smazán' })
  await router.push(back.value)
}, 'Recept se nepodařilo smazat.')
const busy = computed(() => writer.state.value === 'pending' || remover.busy.value || importer.busy.value ||
  htmlImporter.busy.value || paster.busy.value || preparingPhoto.value)
const instructionError = computed(() => instructions.value.trim().length > 2000 ? 'Zkrať postup na nejvýše 2 000 znaků.' : undefined)

async function save() {
  if (busy.value || !ready.value || !name.value.trim() || instructionError.value) return
  const owner = userId.value
  const saved = await writer.run(id.value, {
    name: name.value.trim(), servings: servingCount.value!, ingredients: ingredients.value,
    instructions: instructions.value.trim() || null, source_url: sourceUrl.value,
    ...(photo.value !== (data.data.value?.photo_data ?? null) ? { photo_data: photo.value } : {}),
  })
  if (!saved || owner !== userId.value) return
  showNotification({ tone: 'success', title: 'Recept uložen' })
  await router.push(back.value)
}
</script>

<template>
  <div class="recipe-editor stack">
    <PageHeader :title="id ? 'Upravit recept' : 'Nový recept'" :back="back" back-label="Recepty" />

    <section v-if="showImport" class="card stack-sm" aria-labelledby="recipe-import-title">
      <h2 id="recipe-import-title" class="text-body-md-semibold">Import z odkazu</h2>
      <form class="stack-sm" @submit.prevent="importer.run()">
        <AppField v-model="url" label="Odkaz na recept" inputmode="url" :maxlength="2048" required :disabled="busy" @paste="importPastedLink" />
        <p v-if="importer.error.value" class="notice notice--error text-body-sm" role="alert">{{ importer.error.value }}</p>
        <AppButton block type="submit" variant="secondary" :busy="importer.busy.value" :disabled="busy || !url.trim()">Načíst recept</AppButton>
      </form>
      <details class="stack-sm" :open="Boolean(importer.error.value)">
        <summary class="text-body-sm-semibold">Vložit nebo nahrát HTML</summary>
        <div class="stack-sm">
          <p v-if="recipeLink" class="text-body-sm"><a :href="recipeLink" target="_blank" rel="noopener noreferrer">Otevřít recept na webu ↗</a></p>
          <p class="text-body-sm">V otevřeném receptu stiskni Ctrl+S (na Macu ⌘+S) a ulož stránku jako HTML. Pak vyber uložený soubor.</p>
          <input ref="recipeFile" type="file" accept=".html,.htm,.txt,text/html,text/plain" hidden :disabled="busy" @change="importRecipeFile" />
          <AppButton block variant="secondary" :disabled="busy" :busy="htmlImporter.busy.value && !recipeHtml.trim()" @click="recipeFile?.click()">
            Nahrát soubor s HTML
          </AppButton>
        </div>
        <form class="stack-sm" @submit.prevent="htmlImporter.run(recipeHtml)">
          <AppField v-model="recipeHtml" label="HTML receptu" multiline :disabled="busy"
            hint="Sem můžeš vložit zkopírovaný zdrojový kód." />
          <AppButton v-if="recipeHtml.trim()" block type="submit" variant="secondary" :busy="htmlImporter.busy.value" :disabled="busy">
            Načíst vložené HTML
          </AppButton>
        </form>
        <p v-if="htmlImporter.error.value" class="notice notice--error text-body-sm" role="alert">{{ htmlImporter.error.value }}</p>
      </details>
      <form v-if="importer.error.value && pasteLimit > 0" class="stack-sm" @submit.prevent="addPastedIngredients">
        <AppField v-model="pastedIngredients" label="Zkopírované suroviny" multiline :disabled="busy"
          hint="Vlož každou surovinu na samostatný řádek."
          :error="pastedLines.length > pasteLimit ? `Můžeš přidat nejvýše ${pasteLimit} dalších surovin.` : undefined" />
        <p v-if="paster.error.value" class="notice notice--error text-body-sm" role="alert">{{ paster.error.value }}</p>
        <AppButton block type="submit" variant="secondary" :busy="paster.busy.value" :disabled="busy || !pastedLines.length || pastedLines.length > pasteLimit">
          Přidat suroviny ze seznamu
        </AppButton>
      </form>
    </section>

    <PageState :loading="data.loading.value" :error="data.error.value" :empty="id !== null && !data.data.value"
      empty-title="Recept nebyl nalezen" @retry="data.reload">
      <form class="stack recipe-form" novalidate @submit.prevent="save">
        <section class="card recipe-overview" aria-label="Údaje o receptu">
          <div class="recipe-details">
            <AppField v-model="name" label="Název receptu" :maxlength="120" required :disabled="busy" />
            <AppField v-model="servings" label="Počet porcí celého receptu" inputmode="numeric" required :disabled="busy"
              :error="servingCount === null ? 'Zadej celé číslo od 1 do 1000.' : undefined" />
            <p v-if="sourceUrl" class="text-body-sm"><a :href="sourceUrl" target="_blank" rel="noopener noreferrer">Původní recept ↗</a></p>
          </div>
          <div class="recipe-photo stack-sm">
            <input ref="photoInput" type="file" accept="image/*" hidden :disabled="busy" @change="selectPhoto" />
            <template v-if="photo">
              <img class="recipe-cover" :src="photo" alt="Fotka receptu" />
              <div class="recipe-photo-actions">
                <AppButton variant="secondary" :disabled="busy" :busy="preparingPhoto" @click="photoInput?.click()">Změnit fotku</AppButton>
                <AppButton variant="text" :disabled="busy" @click="removePhoto">Odebrat fotku</AppButton>
              </div>
            </template>
            <AppButton v-else block variant="secondary" class="recipe-photo-picker" :disabled="busy" :busy="preparingPhoto" @click="photoInput?.click()">
              <AppIcon v-if="!preparingPhoto" name="camera" />
              {{ preparingPhoto ? 'Zpracovávám fotku…' : 'Přidat fotku (volitelně)' }}
            </AppButton>
            <p v-if="photoError" class="notice notice--error text-body-sm" role="alert">{{ photoError }}</p>
          </div>
        </section>

        <section class="card recipe-section" aria-labelledby="recipe-ingredients-title">
          <h2 id="recipe-ingredients-title" class="text-body-lg-semibold">Suroviny</h2>
          <p v-if="needsReview" class="muted text-body-sm" role="status">Doplň suroviny označené vykřičníkem.</p>
          <TransitionGroup tag="ul" role="list" name="recipe-ingredient" class="list-reset ingredient-list" :class="{ 'ingredient-list--empty': !draft.length }">
            <li v-for="(row, index) in draft" :key="row.key" class="ingredient">
              <div class="ingredient-summary">
                <FoodImage v-if="row.food" :src="ingredientImage(row.food)" :size="40" />
                <div class="ingredient-name">
                  <span class="text-body-sm-semibold">{{ row.food?.name ?? row.sourceText }}</span>
                  <p v-if="row.food && row.sourceText" class="muted text-body-xs">{{ row.sourceText }}</p>
                  <p v-if="ingredientIssue(row)" class="ingredient-issue text-body-xs">
                    <span class="ingredient-warning" aria-hidden="true">!</span> {{ ingredientIssue(row) }}
                  </p>
                </div>
              </div>
              <AppField v-if="row.food" v-model="row.quantity" class="ingredient-quantity" :label="`Množství (${row.food.base_unit}) – ${index + 1}`"
                inputmode="decimal" :suffix="row.food.base_unit" :disabled="busy" required
                :error="(row.quantity || !row.sourceText) && recipeAmount(row.quantity, 100000) === null ? 'Zadej kladné množství (nejvýše dvě desetinná místa).' : undefined" />
              <div class="ingredient-actions">
                <AppButton variant="text" :disabled="busy" :aria-label="`${row.food ? 'Změnit' : 'Přiřadit'} surovinu ${index + 1}`" @click="chooseIngredient(row)">
                  {{ row.food ? 'Změnit' : 'Přiřadit potravinu' }}
                </AppButton>
                <AppButton variant="text" :disabled="busy" :aria-label="`Odebrat surovinu ${index + 1}`" @click="removeIngredient(row.key)">Odebrat</AppButton>
              </div>
            </li>
          </TransitionGroup>

          <div v-if="activeIngredient || addingIngredient" ref="searchRoot" class="ingredient-search stack-sm">
            <AppField v-model="query" :label="activeIngredient ? `Přiřadit ${activeIngredient.sourceText ?? activeIngredient.food?.name}` : 'Přidat surovinu'"
              type="search" :maxlength="200" :disabled="busy" placeholder="Název potraviny" @keydown.enter.prevent />
            <PageState v-if="query.trim().length >= 2" :loading="searching" :error="searchError ? 'Potraviny se nepodařilo načíst.' : null"
              :empty="!matches.length" empty-title="Žádné potraviny s údaji o energii" @retry="searchAttempt++">
              <ul class="list-reset">
                <li v-for="food in matches" :key="food.id" class="list-row">
                  <div class="ingredient-summary">
                    <FoodImage :src="food.image_url" :size="40" />
                    <div class="ingredient-name">
                      <span class="text-body-sm-semibold">{{ food.name }}</span>
                      <span v-if="food.brand" class="muted text-body-xs">{{ food.brand }}</span>
                    </div>
                  </div>
                  <AppButton variant="secondary" :disabled="busy" :aria-label="`Vybrat ${food.name}`" @click="selectFood(food)">Vybrat</AppButton>
                </li>
              </ul>
            </PageState>
            <AppButton variant="text" class="ingredient-add" :disabled="busy" @click="cancelSelection">Zrušit výběr</AppButton>
          </div>
          <AppButton v-else-if="draft.length < MAX_RECIPE_INGREDIENTS" block variant="secondary" :disabled="busy" @click="addIngredient">
            <AppIcon name="plus-16" /> Přidat surovinu
          </AppButton>
          <p v-else class="muted text-body-xs">Jeden recept může obsahovat až {{ MAX_RECIPE_INGREDIENTS }} surovin.</p>
          <FoodImageCredit v-if="draft.some((row) => ingredientImage(row.food)) || matches.some((food) => food.image_url)" />
        </section>

        <section class="card recipe-section" aria-labelledby="recipe-portion-title">
          <h2 id="recipe-portion-title" class="text-body-lg-semibold">Na jednu porci</h2>
          <dl v-if="ready" class="nutrients" aria-live="polite">
            <div v-for="field in QUICK_NUTRIENT_FIELDS" :key="field.code">
              <dt class="muted text-body-xs">{{ field.label }}</dt>
              <dd class="text-body-md-semibold">{{ nutrients[field.code] === undefined ? '—' : `${num(nutrients[field.code], field.unit === 'kcal' ? 0 : 1)} ${field.unit}` }}</dd>
            </div>
          </dl>
          <p v-else class="muted text-body-sm">Zadej počet porcí a množství všech vybraných surovin.</p>
        </section>

        <div class="card recipe-section">
          <AppField v-model="instructions" label="Postup (volitelně)" placeholder="Jak se recept připravuje?" multiline :maxlength="2000" :disabled="busy"
            :error="instructionError" />
        </div>

        <div class="stack-sm">
          <p v-if="writer.error.value" class="notice notice--error text-body-sm" role="alert">{{ writer.error.value }}</p>
          <AppButton block type="submit" :disabled="busy || !ready || !name.trim() || Boolean(instructionError)" :busy="writer.state.value === 'pending'">Uložit recept</AppButton>
          <AppButton v-if="id" variant="text" class="recipe-delete" :disabled="busy" @click="confirmDelete = true">Smazat recept</AppButton>
        </div>
      </form>
    </PageState>

    <AppDialog v-model:open="confirmDelete" title="Smazat recept?" description="Dřívější záznamy v deníku zůstanou uložené.">
      <p v-if="remover.error.value" class="notice notice--error text-body-sm" role="alert">{{ remover.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" :disabled="remover.busy.value" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remover.busy.value" @click="remover.run()">Smazat recept</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.recipe-editor {
  container-type: inline-size;
}

.recipe-editor > :deep(.page-header) {
  margin-bottom: 0;
}

.recipe-overview,
.recipe-section {
  display: grid;
  gap: var(--space-lg);
  min-width: 0;
}

.recipe-details {
  display: grid;
  gap: var(--space-lg);
  min-width: 0;
}

.recipe-photo {
  min-width: 0;
}

.recipe-cover,
.recipe-form .recipe-photo-picker {
  width: 100%;
  height: clamp(7rem, 32cqi, 12rem);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.recipe-cover {
  display: block;
  object-fit: cover;
}

.recipe-form .recipe-photo-picker {
  min-height: 0;
  white-space: normal;
  border-style: dashed;
  color: var(--color-pill-text);
}

.recipe-form .recipe-photo-picker:hover:not(:disabled) {
  background: var(--color-pill);
}

.recipe-photo-actions,
.ingredient-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
}

.ingredient-add {
  justify-self: start;
  align-self: flex-start;
}

.ingredient-list {
  display: grid;
  gap: var(--space-md);
}

.ingredient-list--empty {
  display: none;
}

.ingredient {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-md) var(--space-lg);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.ingredient-quantity {
  max-width: 12rem;
}

.ingredient-search {
  padding: var(--space-md);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
}

.ingredient-name {
  display: grid;
  gap: var(--space-sm);
  justify-items: start;
  min-width: 0;
  overflow-wrap: anywhere;
}

.ingredient-summary {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}

.ingredient-summary > .ingredient-name {
  flex: 1;
}

.ingredient-issue {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  color: var(--color-state-danger-strong);
}

.ingredient-warning {
  display: grid;
  flex: none;
  width: 1.15rem;
  height: 1.15rem;
  place-items: center;
  border: 1px solid currentColor;
  border-radius: 50%;
  font-weight: 600;
  line-height: 1;
}

.ingredient-actions {
  grid-column: 1 / -1;
}

.ingredient-actions > .app-button,
.recipe-photo-actions > .app-button--text {
  color: var(--color-primary-700);
}

.nutrients {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-md);
  margin: 0;
}

.nutrients > div {
  display: grid;
  gap: var(--space-sm);
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--color-neutral-100);
}

.nutrients > div:first-child {
  background: var(--color-pill);
  color: var(--color-pill-text);
}

.nutrients > div:first-child dt {
  color: inherit;
}

.nutrients dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.recipe-form .recipe-delete {
  align-self: center;
  color: var(--color-state-danger-strong);
}

@container (min-width: 530px) {
  .recipe-overview {
    grid-template-columns: minmax(0, 1fr) minmax(0, .8fr);
  }

  .ingredient {
    grid-template-columns: minmax(0, 1fr) minmax(9rem, 11rem) auto;
  }

  .ingredient-actions {
    grid-column: auto;
  }
}

@container (min-width: 360px) and (max-width: 529px) {
  .ingredient {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .ingredient-summary {
    grid-column: 1 / -1;
  }

  .ingredient-actions {
    grid-column: auto;
    align-self: end;
  }
}

@container (max-width: 420px) {
  .nutrients {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: no-preference) {
  .recipe-ingredient-enter-active,
  .recipe-ingredient-move {
    transition: opacity 170ms ease-out, transform 170ms ease-out;
  }

  .recipe-ingredient-enter-from {
    opacity: 0;
    transform: translateY(5px);
  }

  .ingredient-search,
  .recipe-cover {
    animation: recipe-reveal 170ms ease-out both;
  }

  @keyframes recipe-reveal {
    from { opacity: 0; }
    to { opacity: 1; }
  }
}
</style>
