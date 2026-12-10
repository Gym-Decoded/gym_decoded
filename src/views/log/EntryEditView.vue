<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LoggingMealPicker from '../../components/logging/LoggingMealPicker.vue'
import QuickNutritionFields from '../../components/logging/QuickNutritionFields.vue'
import { parseQuickNutrition, quickNutritionDraft, type MealType } from '../../lib/nutrition'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import { useAction, useLoader } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { num, parseDecimal } from '../../lib/format'
import { recipePortions } from '../../lib/recipes'
import { isIsoDate } from '../../lib/dates'
import { useSession } from '../../lib/session'
import { diaryRoute } from '../../lib/logging-route'
import { deleteEntry, getEntry, updateEntry, updateQuickNutrition } from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()
const { today } = useSession()

const entry = useLoader(() => getEntry(Number(route.params.id)))
void entry.reload()

const quantity = ref('')
const servings = ref('')
const meal = ref<MealType | null>(null)
const day = ref('')
const confirmDelete = ref(false)
const quick = computed(() => entry.data.value?.source === 'quick_add')
const recipe = computed(() => entry.data.value?.source === 'recipe')
const nutritionDraft = ref(quickNutritionDraft())
const nutritionValues = computed(() => parseQuickNutrition(nutritionDraft.value))

watch(
  () => entry.data.value,
  (e) => {
    if (!e) return
    quantity.value = String(e.quantity).replace('.', ',')
    servings.value = String(e.servings).replace('.', ',')
    meal.value = e.meal
    day.value = e.logged_on
    nutritionDraft.value = quickNutritionDraft(e.nutrients)
  },
)

const qValue = computed(() => parseDecimal(quantity.value))
const sValue = computed(() => parseDecimal(servings.value))
const invalid = computed(() => !qValue.value || qValue.value <= 0 || qValue.value > 100000 || !sValue.value || sValue.value <= 0 || sValue.value > 1000)
const canSave = computed(() => meal.value && isIsoDate(day.value) && (quick.value ? nutritionValues.value !== null : !invalid.value))

function backToDiary(target: string) {
  return router.push(diaryRoute(target, today()))
}

const save = useAction(async () => {
  const e = entry.data.value
  if (!e || !canSave.value || !meal.value) return
  if (quick.value) await updateQuickNutrition(e.id, day.value, meal.value, nutritionValues.value!)
  else await updateEntry(e.id, { quantity: qValue.value!, servings: sValue.value!, meal: meal.value, logged_on: day.value })
  await backToDiary(day.value)
}, 'Změny se nepodařilo uložit. Údaje zůstaly ve formuláři.')

const remove = useAction(async () => {
  const e = entry.data.value
  if (!e) return
  await deleteEntry(e.id)
  confirmDelete.value = false
  showNotification({ tone: 'danger', title: `„${e.name}“ smazáno` })
  await backToDiary(e.logged_on)
}, 'Záznam se nepodařilo smazat.')
</script>

<template>
  <div class="stack">
    <PageState :loading="entry.loading.value" :error="entry.error.value" :empty="!entry.loading.value && !entry.data.value && !entry.error.value" empty-title="Záznam neexistuje" @retry="entry.reload">
      <template v-if="entry.data.value">
        <PageHeader :title="entry.data.value.name" :back="diaryRoute(entry.data.value.logged_on, today())" back-label="Deník">
          <template v-if="!quick && (!recipe || entry.data.value.recipe_photo_data)" #leading>
            <FoodImage :src="entry.data.value.recipe_photo_data ?? entry.data.value.foods?.image_url" :alt="`Fotografie: ${entry.data.value.name}`" :size="88" />
          </template>
          <FoodImageCredit v-if="entry.data.value.foods?.image_url" />
        </PageHeader>
        <form class="card" novalidate @submit.prevent="save.run()">
          <template v-if="quick">
            <QuickNutritionFields v-model="nutritionDraft" :disabled="save.busy.value" />
            <p v-if="!nutritionValues" class="danger-text text-body-xs" role="alert">Zadej kalorie a případně makra jako nezáporná čísla.</p>
          </template>
          <template v-else>
            <p class="muted text-body-sm">
              Uloženo: {{ recipe ? recipePortions(entry.data.value.servings) : `${num(entry.data.value.amount)} ${entry.data.value.base_unit}` }} · {{ Math.round(entry.data.value.energy_kcal ?? 0) }} kcal
              <template v-if="entry.data.value.portion_label"> · {{ entry.data.value.portion_label }}</template>
            </p>
            <AppField v-if="!recipe" v-model="quantity" :label="`Množství jedné porce (${entry.data.value.base_unit})`" inputmode="decimal" :suffix="entry.data.value.base_unit" />
            <AppField v-model="servings" label="Počet porcí" inputmode="decimal" />
            <p v-if="invalid" class="danger-text text-body-xs" role="alert">{{ recipe ? 'Počet porcí musí být kladný.' : 'Množství i počet porcí musí být kladná čísla.' }}</p>
          </template>
          <LoggingMealPicker v-model="meal" label="Část dne" />
          <AppField v-model="day" label="Datum" type="date" />
          <p v-if="!quick && !recipe" class="muted text-body-xs">Při změně množství se živiny přepočítají podle údajů produktu na 100 {{ entry.data.value.base_unit }}.</p>
          <p v-if="save.error.value" class="danger-text text-body-sm" role="alert">{{ save.error.value }}</p>
          <div class="form-actions">
            <AppButton type="submit" :busy="save.busy.value" :disabled="!canSave || remove.busy.value">Uložit změny</AppButton>
            <AppButton variant="secondary" :disabled="save.busy.value || remove.busy.value" @click="confirmDelete = true">Smazat záznam</AppButton>
          </div>
        </form>
      </template>
    </PageState>
    <AppDialog v-model:open="confirmDelete" title="Smazat záznam?" description="Záznam zmizí z deníku i ze součtů.">
      <p v-if="remove.error.value" class="danger-text text-body-sm" role="alert">{{ remove.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="remove.busy.value" @click="remove.run()">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>
