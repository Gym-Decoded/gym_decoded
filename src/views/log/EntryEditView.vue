<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LoggingMealPicker from '../../components/logging/LoggingMealPicker.vue'
import type { LoggingMeal } from '../../components/logging/logging'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import { useLoader } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { errorMessage } from '../../lib/errors'
import { num, parseDecimal } from '../../lib/format'
import { deleteEntry, getEntry, updateEntry } from '../../lib/api/diary'

const route = useRoute()
const router = useRouter()

const entry = useLoader(() => getEntry(Number(route.params.id)))
void entry.reload()

const quantity = ref('')
const servings = ref('')
const meal = ref<LoggingMeal | null>(null)
const day = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const confirmDelete = ref(false)

watch(
  () => entry.data.value,
  (e) => {
    if (!e) return
    quantity.value = String(e.quantity).replace('.', ',')
    servings.value = String(e.servings).replace('.', ',')
    meal.value = e.meal
    day.value = e.logged_on
  },
)

const qValue = computed(() => parseDecimal(quantity.value))
const sValue = computed(() => parseDecimal(servings.value))
const invalid = computed(() => !qValue.value || qValue.value <= 0 || qValue.value > 100000 || !sValue.value || sValue.value <= 0 || sValue.value > 1000)

function backToDiary(target: string) {
  return router.push({ path: '/denik', query: { den: target } })
}

async function save() {
  const e = entry.data.value
  if (!e || invalid.value || !meal.value) return
  busy.value = true
  error.value = null
  try {
    await updateEntry(e.id, { quantity: qValue.value!, servings: sValue.value!, meal: meal.value, logged_on: day.value })
    await backToDiary(day.value)
  } catch (err) {
    error.value = errorMessage(err, 'Změny se nepodařilo uložit. Údaje zůstaly ve formuláři.')
  } finally {
    busy.value = false
  }
}

async function remove() {
  const e = entry.data.value
  if (!e) return
  busy.value = true
  try {
    await deleteEntry(e.id)
    confirmDelete.value = false
    showNotification({ tone: 'danger', title: `„${e.name}“ smazáno` })
    await backToDiary(e.logged_on)
  } catch (err) {
    error.value = errorMessage(err, 'Záznam se nepodařilo smazat.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageState :loading="entry.loading.value" :error="entry.error.value" :empty="!entry.loading.value && !entry.data.value && !entry.error.value" empty-title="Záznam neexistuje" @retry="entry.reload">
      <template v-if="entry.data.value">
        <PageHeader :title="entry.data.value.name" :back="`/denik?den=${entry.data.value.logged_on}`" back-label="Deník">
          <template #leading>
            <FoodImage :src="entry.data.value.foods?.image_url" :alt="`Fotografie: ${entry.data.value.name}`" :size="88" />
          </template>
          <FoodImageCredit v-if="entry.data.value.foods?.image_url" />
        </PageHeader>
        <form class="card" novalidate @submit.prevent="save">
          <p class="muted text-body-sm">
            Uloženo: {{ num(entry.data.value.amount) }} {{ entry.data.value.base_unit }} · {{ Math.round(entry.data.value.energy_kcal ?? 0) }} kcal
            <template v-if="entry.data.value.portion_label"> · {{ entry.data.value.portion_label }}</template>
          </p>
          <AppField v-model="quantity" :label="`Množství jedné porce (${entry.data.value.base_unit})`" inputmode="decimal" :suffix="entry.data.value.base_unit" />
          <AppField v-model="servings" label="Počet porcí" inputmode="decimal" />
          <p v-if="invalid" class="danger-text text-body-xs" role="alert">Množství i počet porcí musí být kladná čísla.</p>
          <LoggingMealPicker v-model="meal" label="Část dne" />
          <AppField v-model="day" label="Datum" type="date" />
          <p class="muted text-body-xs">Při změně množství se živiny přepočítají podle údajů produktu na 100 {{ entry.data.value.base_unit }}.</p>
          <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
          <div class="form-actions">
            <AppButton type="submit" :busy="busy" :disabled="invalid">Uložit změny</AppButton>
            <AppButton variant="secondary" :disabled="busy" @click="confirmDelete = true">Smazat záznam</AppButton>
          </div>
        </form>
      </template>
    </PageState>
    <AppDialog v-model:open="confirmDelete" title="Smazat záznam?" description="Záznam zmizí z deníku i ze součtů.">
      <template #actions>
        <AppButton variant="secondary" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="busy" @click="remove">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>
