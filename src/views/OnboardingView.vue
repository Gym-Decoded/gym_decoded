<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandSymbol from '../components/brand/BrandSymbol.vue'
import OnboardingOption from '../components/onboarding/OnboardingOption.vue'
import AppButton from '../components/app/AppButton.vue'
import AppField from '../components/app/AppField.vue'
import { loadProfile, signOut, useSession, browserTimeZone } from '../lib/session'
import { readUserItem, writeUserItem, newRequestId } from '../lib/storage'
import { errorMessage } from '../lib/errors'
import { parseDecimal } from '../lib/format'
import { addWeight } from '../lib/api/diary'
import {
  applySuggestedTargets,
  recordConsent,
  redeemReferralCode,
  saveTarget,
  suggestTargets,
  updateProfileDetails,
} from '../lib/api/settings'
import { ACTIVITIES, GOALS, PLANNING, type Activity, type Goal, type Planning, type Sex } from '../lib/profileOptions'

interface Draft {
  step: number
  goals: Goal[]
  activity: Activity | null
  planning: Planning | null
  sex: Sex | null
  age: string
  height: string
  weight: string
  timezone: string
  consent: boolean | null
  referral: string
  weightRequestId: string
  target: { energy_kcal: string; protein_g: string; carbs_g: string; fat_g: string; water_ml: string }
}

const route = useRoute()
const router = useRouter()
const { userId, details, today } = useSession()

const STEPS = ['Cíle', 'Životní styl', 'Tvoje data', 'Denní cíl', 'Doporučení']
const draft = reactive<Draft>({
  step: 0,
  goals: [],
  activity: null,
  planning: null,
  sex: null,
  age: '',
  height: '',
  weight: '',
  timezone: browserTimeZone(),
  consent: null,
  referral: '',
  weightRequestId: newRequestId(),
  target: { energy_kcal: '2000', protein_g: '120', carbs_g: '220', fat_g: '70', water_ml: '2500' },
})
const busy = ref(false)
const error = ref<string | null>(null)
const suggestion = ref<{ energy_kcal: number; protein_g: number; carbs_g: number; fat_g: number } | null>(null)

onMounted(() => {
  const saved = readUserItem<Draft>(userId.value ?? undefined, 'onboarding')
  if (saved) Object.assign(draft, saved)
  else if (details.value) {
    draft.goals = [...(details.value.goals ?? [])]
    draft.activity = details.value.activity_level
    draft.planning = details.value.meal_planning
    draft.sex = details.value.sex
    draft.age = details.value.age_years?.toString() ?? ''
    draft.height = details.value.height_cm?.toString() ?? ''
  }
})

watch(draft, (value) => writeUserItem(userId.value ?? undefined, 'onboarding', value), { deep: true })

function toggleGoal(goal: Goal, on: boolean) {
  if (on && !draft.goals.includes(goal)) {
    if (draft.goals.length >= 3) return
    draft.goals.push(goal)
  } else if (!on) {
    draft.goals = draft.goals.filter((g) => g !== goal)
  }
}

const dataErrors = computed(() => {
  const age = parseDecimal(draft.age)
  const height = parseDecimal(draft.height)
  const weight = parseDecimal(draft.weight)
  return {
    age: draft.age && (age == null || !Number.isInteger(age) || age < 13 || age > 120) ? 'Věk zadej v celých letech (13–120).' : null,
    height: draft.height && (height == null || height < 80 || height > 260) ? 'Výška musí být 80–260 cm.' : null,
    weight: draft.weight && (weight == null || weight < 20 || weight > 400) ? 'Hmotnost musí být 20–400 kg.' : null,
  }
})

async function next() {
  error.value = null
  const uid = userId.value
  if (!uid) return
  busy.value = true
  try {
    if (draft.step === 0) {
      if (draft.goals.length === 0) throw new Error('goals')
      await updateProfileDetails(uid, { goals: draft.goals })
    } else if (draft.step === 1) {
      await updateProfileDetails(uid, { activity_level: draft.activity, meal_planning: draft.planning })
    } else if (draft.step === 2) {
      if (dataErrors.value.age || dataErrors.value.height || dataErrors.value.weight) throw new Error('data')
      await updateProfileDetails(uid, {
        sex: draft.sex,
        age_years: draft.age ? Number(parseDecimal(draft.age)) : null,
        height_cm: draft.height ? parseDecimal(draft.height) : null,
        timezone: draft.timezone,
      })
      const weight = parseDecimal(draft.weight)
      if (weight != null) await addWeight(draft.weightRequestId, today(), weight)
    } else if (draft.step === 3) {
      await saveTargets()
    } else if (draft.step === 4) {
      await finish()
      return
    }
    draft.step += 1
  } catch (e) {
    const message = (e as Error).message
    error.value =
      message === 'goals'
        ? 'Vyber alespoň jeden cíl.'
        : message === 'data'
          ? 'Oprav prosím zvýrazněné údaje.'
          : errorMessage(e, 'Krok se nepodařilo uložit. Zkus to prosím znovu.')
  } finally {
    busy.value = false
  }
}

async function setConsent(granted: boolean) {
  error.value = null
  busy.value = true
  try {
    await recordConsent('personalization', granted, 'onboarding')
    draft.consent = granted
    suggestion.value = null
    if (granted) {
      const s = await suggestTargets()
      if (s) {
        suggestion.value = s
        draft.target = {
          energy_kcal: String(s.energy_kcal),
          protein_g: String(s.protein_g),
          carbs_g: String(s.carbs_g),
          fat_g: String(s.fat_g),
          water_ml: String(s.water_ml ?? 2500),
        }
      } else {
        error.value = 'Pro návrh chybí věk, výška, váha, pohlaví nebo aktivita. Cíle můžeš zadat ručně.'
      }
    }
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function saveTargets() {
  const uid = userId.value!
  const values = {
    energy_kcal: parseDecimal(draft.target.energy_kcal),
    protein_g: parseDecimal(draft.target.protein_g),
    carbs_g: parseDecimal(draft.target.carbs_g),
    fat_g: parseDecimal(draft.target.fat_g),
    water_ml: parseDecimal(draft.target.water_ml),
  }
  if (Object.values(values).some((v) => v == null || v < 0) || values.energy_kcal! < 800 || values.energy_kcal! > 6000) {
    throw Object.assign(new Error('targets'), { code: '22023' })
  }
  const unchanged =
    suggestion.value &&
    values.energy_kcal === suggestion.value.energy_kcal &&
    values.protein_g === suggestion.value.protein_g &&
    values.carbs_g === suggestion.value.carbs_g &&
    values.fat_g === suggestion.value.fat_g
  if (unchanged && draft.consent) await applySuggestedTargets(today())
  else
    await saveTarget(uid, today(), {
      energy_kcal: Math.round(values.energy_kcal!),
      protein_g: Math.round(values.protein_g!),
      carbs_g: Math.round(values.carbs_g!),
      fat_g: Math.round(values.fat_g!),
      water_ml: Math.round(values.water_ml!),
    })
}

async function finish() {
  const uid = userId.value!
  if (draft.referral.trim()) {
    const ok = await redeemReferralCode(draft.referral.trim()).catch(() => false)
    if (!ok) {
      error.value = 'Doporučovací kód není platný. Oprav ho nebo pole nech prázdné.'
      return
    }
  }
  if (!details.value?.terms_accepted_at) {
    await recordConsent('terms', true, 'onboarding')
    await recordConsent('privacy', true, 'onboarding')
  }
  if (!details.value?.onboarding_completed_at) {
    await updateProfileDetails(uid, { onboarding_completed_at: new Date().toISOString() })
  }
  await loadProfile(true)
  writeUserItem(uid, 'onboarding', null)
  const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/denik'
  await router.replace(redirect)
}

async function logout() {
  await signOut()
  await router.replace('/prihlaseni')
}
</script>

<template>
  <div class="auth-page">
    <BrandSymbol :size="40" label="Gym Decoded" />
    <div class="auth-page__card onboarding">
      <p class="muted text-body-xs">Krok {{ draft.step + 1 }} z {{ STEPS.length }} · {{ STEPS[draft.step] }}</p>
      <div class="onboarding__progress" role="progressbar" :aria-valuenow="draft.step + 1" aria-valuemin="1" :aria-valuemax="STEPS.length">
        <span :style="{ width: `${((draft.step + 1) / STEPS.length) * 100}%` }" />
      </div>

      <section v-if="draft.step === 0" class="stack-sm" aria-labelledby="ob-goals">
        <h1 id="ob-goals" class="text-heading-xs-m">Co je tvým cílem?</h1>
        <p class="muted text-body-sm">Vyber až tři cíle.</p>
        <OnboardingOption
          v-for="goal in GOALS"
          :key="goal.value"
          kind="checkbox"
          :label="goal.label"
          :model-value="draft.goals.includes(goal.value)"
          :disabled="!draft.goals.includes(goal.value) && draft.goals.length >= 3"
          @update:model-value="toggleGoal(goal.value, $event)"
        />
      </section>

      <section v-else-if="draft.step === 1" class="stack-sm" aria-labelledby="ob-life">
        <h1 id="ob-life" class="text-heading-xs-m">Běžný den</h1>
        <fieldset class="stack-sm onboarding__fieldset">
          <legend class="text-body-sm-semibold">Jak jsi aktivní?</legend>
          <OnboardingOption
            v-for="a in ACTIVITIES"
            :key="a.value"
            kind="radio"
            name="activity"
            :value="a.value"
            :label="a.label"
            :description="a.description"
            show-description
            :model-value="draft.activity === a.value"
            @update:model-value="$event && (draft.activity = a.value)"
          />
        </fieldset>
        <fieldset class="stack-sm onboarding__fieldset">
          <legend class="text-body-sm-semibold">Jak často si plánuješ jídla?</legend>
          <div class="row">
            <button
              v-for="p in PLANNING"
              :key="p.value"
              type="button"
              class="chip"
              :aria-pressed="draft.planning === p.value"
              @click="draft.planning = p.value"
            >
              {{ p.label }}
            </button>
          </div>
        </fieldset>
      </section>

      <section v-else-if="draft.step === 2" class="stack-sm" aria-labelledby="ob-data">
        <h1 id="ob-data" class="text-heading-xs-m">Tvoje data</h1>
        <p class="muted text-body-sm">Údaje jsou soukromé. Bez souhlasu s personalizací se pro doporučení nepoužijí.</p>
        <fieldset class="onboarding__fieldset">
          <legend class="text-body-sm-semibold">Pohlaví (pro výpočet energie)</legend>
          <div class="row">
            <button type="button" class="chip" :aria-pressed="draft.sex === 'female'" @click="draft.sex = 'female'">Žena</button>
            <button type="button" class="chip" :aria-pressed="draft.sex === 'male'" @click="draft.sex = 'male'">Muž</button>
            <button type="button" class="chip" :aria-pressed="draft.sex === null" @click="draft.sex = null">Neuvádět</button>
          </div>
        </fieldset>
        <AppField v-model="draft.age" label="Věk" inputmode="numeric" suffix="let" :error="dataErrors.age" />
        <AppField v-model="draft.height" label="Výška" inputmode="decimal" suffix="cm" :error="dataErrors.height" />
        <AppField v-model="draft.weight" label="Hmotnost" inputmode="decimal" suffix="kg" :error="dataErrors.weight" hint="Uloží se jako dnešní měření." />
        <AppField v-model="draft.timezone" label="Časové pásmo" hint="Podle něj se počítá dnešní den v deníku." />
      </section>

      <section v-else-if="draft.step === 3" class="stack-sm" aria-labelledby="ob-target">
        <h1 id="ob-target" class="text-heading-xs-m">Denní cíl</h1>
        <p class="text-body-sm">
          Smíme z tvých údajů o těle a aktivitě navrhnout výchozí denní cíl kalorií a maker? Souhlas můžeš kdykoli odvolat v Nastavení.
          Nesouvisí se sdílením s přáteli ani s AI zpracováním.
        </p>
        <div class="row">
          <AppButton :variant="draft.consent === true ? 'primary' : 'secondary'" :disabled="busy" @click="setConsent(true)">Ano, navrhnout</AppButton>
          <AppButton :variant="draft.consent === false ? 'primary' : 'secondary'" :disabled="busy" @click="setConsent(false)">Pokračovat bez personalizace</AppButton>
        </div>
        <details class="text-body-xs muted">
          <summary>Jak výpočet funguje</summary>
          Bazální metabolismus podle Mifflin-St Jeor × koeficient aktivity (1,2 / 1,375 / 1,55 / 1,725). Pro hubnutí −20 %, pro nabírání
          +10 %. Bílkoviny 2 g/kg, tuky 1 g/kg, zbytek sacharidy. Vstupy: věk 13–120 let, výška 80–260 cm, hmotnost 20–400 kg.
        </details>
        <template v-if="draft.consent !== null">
          <p class="text-body-sm-semibold">{{ suggestion ? 'Navržený cíl – můžeš ho upravit' : 'Zadej vlastní cíl' }}</p>
          <div class="grid-2">
            <AppField v-model="draft.target.energy_kcal" label="Energie" inputmode="numeric" suffix="kcal" />
            <AppField v-model="draft.target.protein_g" label="Bílkoviny" inputmode="numeric" suffix="g" />
            <AppField v-model="draft.target.carbs_g" label="Sacharidy" inputmode="numeric" suffix="g" />
            <AppField v-model="draft.target.fat_g" label="Tuky" inputmode="numeric" suffix="g" />
            <AppField v-model="draft.target.water_ml" label="Pitný režim" inputmode="numeric" suffix="ml" />
          </div>
        </template>
      </section>

      <section v-else class="stack-sm" aria-labelledby="ob-ref">
        <h1 id="ob-ref" class="text-heading-xs-m">Máš doporučovací kód?</h1>
        <p class="muted text-body-sm">Nepovinné. Kód od kamaráda nebo partnera.</p>
        <AppField v-model="draft.referral" label="Doporučovací kód" :maxlength="32" />
      </section>

      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <div class="row-between">
        <AppButton v-if="draft.step > 0" variant="text" :disabled="busy" @click="draft.step -= 1">Zpět</AppButton>
        <span v-else />
        <AppButton :busy="busy" :disabled="draft.step === 3 && draft.consent === null" @click="next">
          {{ draft.step === STEPS.length - 1 ? 'Dokončit' : 'Pokračovat' }}
        </AppButton>
      </div>
      <button type="button" class="link-button text-body-xs" @click="logout">Odhlásit se</button>
    </div>
  </div>
</template>

<style scoped>
.onboarding {
  max-width: 520px;
}

.onboarding__progress {
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--color-neutral-200);
  overflow: hidden;
}

.onboarding__progress span {
  display: block;
  height: 100%;
  background: var(--color-primary-main);
}

.onboarding__fieldset {
  margin: 0;
  padding: 0;
  border: 0;
}

.onboarding__fieldset legend {
  margin-bottom: var(--space-md);
}
</style>
