<script setup lang="ts">
import { reactive, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import { useLoader } from '../../lib/mutation'
import { useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { kcal, parseDecimal } from '../../lib/format'
import { formatDate } from '../../lib/dates'
import { getCurrentTarget, saveTarget, suggestTargets } from '../../lib/api/settings'

const { userId, details, today } = useSession()

const form = reactive({ energy_kcal: '', protein_g: '', carbs_g: '', fat_g: '', water_ml: '', from: today() })
const target = useLoader(async () => {
  const t = await getCurrentTarget(today())
  if (t) {
    Object.assign(form, {
      energy_kcal: String(t.energy_kcal),
      protein_g: String(t.protein_g ?? ''),
      carbs_g: String(t.carbs_g ?? ''),
      fat_g: String(t.fat_g ?? ''),
      water_ml: String(t.water_ml ?? ''),
    })
  }
  return t
})
void target.reload()

const busy = ref(false)
const error = ref<string | null>(null)
const message = ref<string | null>(null)

async function suggest() {
  error.value = null
  message.value = null
  busy.value = true
  try {
    const s = await suggestTargets()
    if (!s) {
      error.value = 'Pro návrh chybí věk, výška, váha, pohlaví nebo aktivita v profilu.'
      return
    }
    Object.assign(form, {
      energy_kcal: String(s.energy_kcal),
      protein_g: String(s.protein_g),
      carbs_g: String(s.carbs_g),
      fat_g: String(s.fat_g),
      water_ml: String(s.water_ml ?? form.water_ml),
    })
    message.value = `Návrh: ${kcal(s.energy_kcal)}. Zkontroluj ho a ulož.`
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function save() {
  error.value = null
  message.value = null
  const values = {
    energy_kcal: parseDecimal(form.energy_kcal),
    protein_g: parseDecimal(form.protein_g),
    carbs_g: parseDecimal(form.carbs_g),
    fat_g: parseDecimal(form.fat_g),
    water_ml: parseDecimal(form.water_ml),
  }
  if (Object.values(values).some((v) => v == null || v < 0)) {
    error.value = 'Vyplň všechny hodnoty jako nezáporná čísla.'
    return
  }
  if (values.energy_kcal! < 800 || values.energy_kcal! > 10000) {
    error.value = 'Energetický cíl musí být 800–10 000 kcal.'
    return
  }
  if (form.from < today()) {
    error.value = 'Nový cíl může platit nejdřív ode dneška. Starší dny si ponechají původní cíl.'
    return
  }
  busy.value = true
  try {
    await saveTarget(userId.value!, form.from, {
      energy_kcal: Math.round(values.energy_kcal!),
      protein_g: Math.round(values.protein_g!),
      carbs_g: Math.round(values.carbs_g!),
      fat_g: Math.round(values.fat_g!),
      water_ml: Math.round(values.water_ml!),
    })
    message.value = `Uloženo. Cíl platí od ${formatDate(form.from)}.`
    await target.reload()
  } catch (e) {
    error.value = errorMessage(e, 'Cíl se nepodařilo uložit.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Výživové cíle" back="/nastaveni" back-label="Nastavení" />
    <PageState :loading="target.loading.value && !target.data.value" :error="target.error.value" @retry="target.reload">
      <form class="card stack-sm" novalidate @submit.prevent="save">
        <p v-if="target.data.value" class="text-body-sm muted">Aktuální cíl platí od {{ formatDate(target.data.value.effective_from) }}.</p>
        <AppField v-model="form.energy_kcal" label="Energie" inputmode="numeric" suffix="kcal" required />
        <div class="row">
          <AppField v-model="form.protein_g" label="Bílkoviny" inputmode="decimal" suffix="g" required />
          <AppField v-model="form.carbs_g" label="Sacharidy" inputmode="decimal" suffix="g" required />
          <AppField v-model="form.fat_g" label="Tuky" inputmode="decimal" suffix="g" required />
        </div>
        <AppField v-model="form.water_ml" label="Pitný režim" inputmode="numeric" suffix="ml" required />
        <AppField v-model="form.from" label="Platí od" type="date" :hint="'Dny před tímto datem si ponechají původní cíl.'" required />
        <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
        <p v-if="message" class="success-text text-body-sm" role="status">{{ message }}</p>
        <div class="form-actions">
          <AppButton v-if="details?.personalization_consent" variant="secondary" :disabled="busy" @click="suggest">Navrhnout podle profilu</AppButton>
          <AppButton type="submit" :busy="busy">Uložit cíl</AppButton>
        </div>
        <p v-if="!details?.personalization_consent" class="text-body-xs muted">
          Automatický návrh je dostupný se <RouterLink to="/nastaveni/souhlasy">souhlasem s personalizací</RouterLink>.
        </p>
      </form>
    </PageState>
  </div>
</template>
