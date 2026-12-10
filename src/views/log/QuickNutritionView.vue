<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import SaveStatus from '../../components/app/SaveStatus.vue'
import LoggingMealPicker from '../../components/logging/LoggingMealPicker.vue'
import QuickNutritionFields from '../../components/logging/QuickNutritionFields.vue'
import { logQuickNutrition } from '../../lib/api/diary'
import { isIsoDate } from '../../lib/dates'
import { diaryRoute, logRoute, useLoggingContext } from '../../lib/logging-route'
import { useMutation } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { parseQuickNutrition, quickNutritionDraft } from '../../lib/nutrition'
import { useSession } from '../../lib/session'

const router = useRouter()
const context = useLoggingContext()
const { today, userId } = useSession()
const day = ref(context.day.value)
const meal = ref(context.meal.value)
const draft = ref(quickNutritionDraft())
const formError = ref('')
const save = useMutation(logQuickNutrition, 'Kalorie se nepodařilo zapsat.')

async function submit() {
  const values = parseQuickNutrition(draft.value)
  formError.value = ''
  if (!values) formError.value = 'Zadej kalorie a případně makra jako nezáporná čísla.'
  else if (!meal.value || !isIsoDate(day.value)) formError.value = 'Vyber část dne a datum.'
  if (!values || !meal.value || formError.value) return

  const owner = userId.value
  const targetDay = day.value
  const result = await save.run(targetDay, meal.value, values)
  if (!result || owner !== userId.value) return
  showNotification({ tone: 'success', title: 'Kalorie zapsány' })
  await router.push(diaryRoute(targetDay, today()))
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Přidat kalorie" :back="logRoute('/zapis/jidlo', context.day.value, context.meal.value)" back-label="Hledání jídla" />
    <form class="card stack" novalidate @submit.prevent="submit">
      <QuickNutritionFields v-model="draft" :disabled="save.state.value === 'pending'" />
      <LoggingMealPicker v-model="meal" label="Část dne" />
      <AppField v-model="day" label="Datum" type="date" :disabled="save.state.value === 'pending'" required />
      <p v-if="formError" role="alert" class="danger-text text-body-sm">{{ formError }}</p>
      <div class="form-actions">
        <AppButton type="submit" :busy="save.state.value === 'pending'">Zapsat kalorie</AppButton>
      </div>
      <SaveStatus v-if="save.state.value === 'error'" :state="save.state.value" :error="save.error.value" @retry="submit" />
    </form>
  </div>
</template>
