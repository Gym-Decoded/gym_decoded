<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppField from '../components/app/AppField.vue'
import AuthButton from '../components/auth/AuthButton.vue'
import AuthLegalLinks from '../components/auth/AuthLegalLinks.vue'
import OnboardingOption from '../components/onboarding/OnboardingOption.vue'
import backIcon from '../assets/auth/chevron-auth.svg'
import lightBackIcon from '../assets/onboarding/back-light.svg'
import habitsIllustration from '../assets/onboarding/habits.svg'
import calendarIllustration from '../assets/onboarding/calendar.svg'
import proteinDot from '../assets/onboarding/protein.svg'
import carbsDot from '../assets/onboarding/carbs.svg'
import fatDot from '../assets/onboarding/fat.svg'
import { addWeight, deleteWeight, updateWeight } from '../lib/api/diary'
import {
  applySuggestedTargets, getConsents, getCurrentTarget, getLegalDocuments, recordConsent, redeemReferralCode,
  saveTarget, suggestTargets, updateProfileCard, updateProfileDetails, type TargetInput,
} from '../lib/api/settings'
import { todayIn } from '../lib/dates'
import { errorMessage } from '../lib/errors'
import { grams, num, parseDecimal } from '../lib/format'
import { ACTIVITIES, GOALS, MAX_GOALS, PLANNING, SEXES, type Activity, type Goal, type Planning, type Sex } from '../lib/profileOptions'
import { browserTimeZone, loadProfile, signOut, useSession } from '../lib/session'
import { newRequestId, readUserItem, writeUserItem } from '../lib/storage'

const STEPS = [
  'Vítej', 'Tvoje cíle', 'První krok', 'Malé návyky', 'Plánování jídla', 'Tvůj styl',
  'Denní aktivita', 'O tobě', 'Tvoje míry', 'Doporučení', 'Podmínky', 'Tvoje data',
] as const
const CONSENT_STEP = STEPS.length
const COMPLETE_STEP = CONSENT_STEP + 1
const weightGoals = new Set<Goal>(['lose_weight', 'maintain_weight', 'gain_weight'])

const goalLabels: Partial<Record<Goal, string>> = {
  maintain_weight: 'Udržet si hmotnost',
  improve_diet: 'Upravit jídelníček',
  manage_stress: 'Lépe zvládat stres',
}
const activityDescriptions: Record<Activity, string> = {
  sedentary: 'Většinu dne sedíš, například při práci u počítače.',
  light: 'Část dne stojíš nebo chodíš, například při výuce či prodeji.',
  active: 'Velkou část dne se pohybuješ, například při obsluze nebo doručování.',
  very_active: 'Většinu dne se věnuješ fyzicky náročné práci, například na stavbě.',
}
const planGoals = {
  lose_weight: 'Hubnutí', gain_weight: 'Nabírání hmotnosti', maintain_weight: 'Udržování hmotnosti',
}
const macros = [
  { key: 'protein_g', label: 'Protein', dot: proteinDot },
  { key: 'carbs_g', label: 'Sacharidy', dot: carbsDot },
  { key: 'fat_g', label: 'Tuky', dot: fatDot },
] as const
const defaultTarget: TargetInput = { energy_kcal: 2500, protein_g: 160, carbs_g: 285, fat_g: 80, water_ml: 2500 }

interface Plan {
  target: TargetInput
  source: 'suggested' | 'existing' | 'manual'
  goal?: string
  note: string
}

interface Draft {
  version: 2
  step: number
  name: string
  goals: Goal[]
  activity: Activity | null
  planning: Planning | null
  sex: Sex | null
  age: string
  country: string
  height: string
  weight: string
  timezone: string
  weightRequestId: string
  weightEntryId: number | null
  referral: string
  terms: boolean
  consent: boolean | null
  plan: Plan | null
  previousTarget: TargetInput | null
}

const route = useRoute()
const router = useRouter()
const { userId, profile, details } = useSession()
const destination = computed(() => {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//') && router.resolve(redirect).path !== '/uvod'
    ? redirect
    : '/denik'
})
const draft = reactive<Draft>({
  version: 2, step: 1,
  name: profile.value?.display_name ?? '',
  goals: [...(details.value?.goals ?? [])],
  activity: details.value?.activity_level ?? null,
  planning: details.value?.meal_planning ?? null,
  sex: details.value?.sex ?? null,
  age: details.value?.age_years?.toString() ?? '',
  country: details.value?.country_code ?? 'CZ',
  height: details.value?.height_cm?.toString() ?? '',
  weight: '', timezone: browserTimeZone(), weightRequestId: newRequestId(), weightEntryId: null,
  referral: details.value?.referral_code ?? '',
  terms: Boolean(details.value?.terms_accepted_at),
  consent: details.value?.personalization_consent ? true : null,
  plan: null, previousTarget: null,
})

const saved = readUserItem<Partial<Draft> & { target?: Record<keyof TargetInput, string> }>(userId.value ?? undefined, 'onboarding')
if (saved?.version === 2) {
  Object.assign(draft, saved)
  if (!Number.isInteger(draft.step) || draft.step < 1 || draft.step > COMPLETE_STEP) draft.step = 1
  if (draft.step === COMPLETE_STEP && !draft.plan) draft.step = CONSENT_STEP
} else if (saved) {
  // The five-step form used a different step order. Keep its answers and collect the new fields.
  const { target, step: oldStep, ...answers } = saved
  Object.assign(draft, answers, { step: 1, version: 2 })
  if (oldStep !== undefined && oldStep >= 3 && saved.consent !== null && target) {
    const energy = parseDecimal(target.energy_kcal)
    const protein = parseDecimal(target.protein_g)
    const carbs = parseDecimal(target.carbs_g)
    const fat = parseDecimal(target.fat_g)
    const water = parseDecimal(target.water_ml)
    if (energy !== null && energy >= 800 && energy <= 6000 && protein !== null && protein >= 0 &&
        carbs !== null && carbs >= 0 && fat !== null && fat >= 0 && water !== null && water >= 0) {
      draft.previousTarget = {
        energy_kcal: Math.round(energy), protein_g: Math.round(protein), carbs_g: Math.round(carbs),
        fat_g: Math.round(fat), water_ml: Math.round(water),
      }
    }
  }
}
if (details.value?.referral_code) draft.referral = details.value.referral_code

const weightGoalCount = computed(() => draft.goals.filter((goal) => weightGoals.has(goal)).length)
if (draft.step > 2 && weightGoalCount.value > 1) draft.step = 2

const heading = useTemplateRef<HTMLElement>('heading')
const content = useTemplateRef<HTMLElement>('content')
const busy = ref(false)
const sliding = ref(false)
const stepTransition = ref('onboarding-forward')
const error = ref('')
const submitted = ref(false)
const complete = computed(() => draft.step === COMPLETE_STEP)
const blueScreen = computed(() => draft.step === 3 || draft.step === 4 || draft.step === 6)
const appliedReferral = computed(() => details.value?.referral_code)
const sexes = [...SEXES].reverse()
const countryNames = new Intl.DisplayNames('cs', { type: 'region', fallback: 'none' })
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const countries = letters.flatMap((first) => letters.flatMap((second) => {
  const value = first + second
  const label = countryNames.of(value)
  return label ? [{ value, label }] : []
})).sort((a, b) => a.label.localeCompare(b.label, 'cs'))

onMounted(() => {
  if (details.value?.onboarding_completed_at) void router.replace(destination.value)
})

watch(draft, (value) => writeUserItem(userId.value ?? undefined, 'onboarding', value), { deep: true })
watch(() => draft.step, (step, previous) => {
  stepTransition.value = step > previous ? 'onboarding-forward' : 'onboarding-backward'
  submitted.value = false
  error.value = ''
}, { flush: 'sync' })
watch(() => draft.step, () => {
  heading.value?.focus({ preventScroll: true })
}, { flush: 'post' })

function deactivateStep(element: Element) {
  if (!(element instanceof HTMLElement)) return
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
}

const age = computed(() => parseDecimal(draft.age))
const height = computed(() => parseDecimal(draft.height))
const weight = computed(() => parseDecimal(draft.weight))
const nameError = computed(() => !draft.name.trim() ? 'Doplň jméno nebo přezdívku.' : null)
const ageError = computed(() => draft.age && (age.value === null || !Number.isInteger(age.value) || age.value < 13 || age.value > 120)
  ? 'Věk zadej v celých letech (13–120).' : null)
const heightError = computed(() => draft.height && (height.value === null || height.value < 80 || height.value > 260)
  ? 'Výška musí být 80–260 cm.' : null)
const weightError = computed(() => draft.weight && (weight.value === null || weight.value < 20 || weight.value > 400)
  ? 'Hmotnost musí být 20–400 kg.' : null)
const validationMessage = computed(() => {
  switch (draft.step) {
    case 2:
      if (weightGoalCount.value > 1) return 'Vyber nejvýš jeden cíl týkající se hmotnosti.'
      return !draft.goals.length || draft.goals.length > MAX_GOALS ? 'Vyber alespoň 1 a nejvýše 3 cíle.' : ''
    case 5: return draft.planning === null ? 'Vyber, jak často plánuješ jídla.' : ''
    case 7: return draft.activity === null ? 'Vyber jednu úroveň aktivity.' : ''
    case 8: return draft.sex === null ? 'Vyber pohlaví pro výpočet energetické potřeby.' : ''
    case 11: return !draft.terms ? 'Pro pokračování potvrď podmínky používání.' : ''
    case CONSENT_STEP: return draft.consent === null ? 'Potvrď souhlas, nebo pokračuj bez personalizace.' : ''
    default: return ''
  }
})

function goalDisabled(goal: Goal) {
  return !draft.goals.includes(goal) && (draft.goals.length >= MAX_GOALS || (weightGoals.has(goal) && weightGoalCount.value > 0))
}

function toggleGoal(goal: Goal, checked: boolean) {
  if (!checked) draft.goals = draft.goals.filter((value) => value !== goal)
  else if (!draft.goals.includes(goal) && !goalDisabled(goal)) draft.goals.push(goal)
}

async function saveMeasurements(uid: string) {
  details.value = await updateProfileDetails(uid, { height_cm: height.value })
  if (weight.value === null) {
    if (draft.weightEntryId !== null) await deleteWeight(draft.weightEntryId)
    draft.weightEntryId = null
    return
  }
  const day = todayIn(draft.timezone)
  const entry = draft.weightEntryId === null
    ? await addWeight(draft.weightRequestId, day, weight.value)
    : await updateWeight(draft.weightEntryId, day, weight.value)
  if (entry.weight_kg !== weight.value && draft.weightEntryId === null) {
    await updateWeight(entry.id, day, weight.value)
  }
  draft.weightEntryId = entry.id
}

async function saveLegalConsents() {
  const [documents, consents] = await Promise.all([getLegalDocuments(), getConsents()])
  const legal = [['terms', 'terms_of_use'], ['privacy', 'privacy_policy']] as const
  for (const [kind, documentKind] of legal) {
    const version = documents.find((document) => document.kind === documentKind)?.version ?? null
    if (!consents.some((event) => event.kind === kind && event.granted && event.document_version === version)) {
      await recordConsent(kind, true, 'onboarding', version)
    }
  }
}

async function useReferral(): Promise<boolean> {
  const code = draft.referral.trim()
  if (!code) return false
  const applied = await redeemReferralCode(code).catch(async (cause: unknown) => {
    // The code may have been redeemed before the response was lost.
    await loadProfile(true)
    if (!details.value?.referral_code) throw cause
    return true
  })
  if (!applied) {
    error.value = 'Doporučovací kód není platný. Oprav ho nebo pokračuj bez kódu.'
    return false
  }
  draft.referral = details.value?.referral_code ?? code.toUpperCase()
  if (details.value) details.value.referral_code = draft.referral
  return true
}

async function preparePlan(granted: boolean): Promise<Plan> {
  const consents = await getConsents()
  if (!consents.some((event) => event.kind === 'personalization' && event.granted === granted)) {
    await recordConsent('personalization', granted, 'onboarding')
  }
  const suggested = granted ? await suggestTargets() : null
  if (suggested) {
    const { energy_kcal, protein_g, carbs_g, fat_g, water_ml = defaultTarget.water_ml, basis, goal } = suggested
    return {
      source: 'suggested',
      target: { energy_kcal, protein_g, carbs_g, fat_g, water_ml },
      goal: goal ? planGoals[goal] : undefined,
      note: basis
        ? `Odhad podle tvých údajů: ${basis.age} let, ${num(basis.height_cm)} cm a ${num(basis.weight_kg)} kg. Cíle můžeš kdykoli upravit.`
        : 'Cíle můžeš kdykoli upravit.',
    }
  }
  const existing = await getCurrentTarget(todayIn(draft.timezone))
  if (existing?.source === 'manual') {
    return { source: 'existing', target: existing, note: 'Cíle můžeš kdykoli upravit.' }
  }
  if (draft.previousTarget) {
    return { source: 'manual', target: draft.previousTarget, note: 'Cíle můžeš kdykoli upravit.' }
  }
  return {
    source: 'manual',
    target: defaultTarget,
    goal: planGoals.maintain_weight,
    note: 'Odhad podle výchozích údajů: 25 let, 180 cm a 80 kg. Cíle můžeš kdykoli upravit.',
  }
}

async function finish(uid: string) {
  const plan = draft.plan
  if (!plan) {
    draft.step = CONSENT_STEP
    return
  }
  const day = todayIn(draft.timezone)
  if (plan.source === 'suggested') await applySuggestedTargets(day)
  if (plan.source === 'manual') await saveTarget(uid, day, plan.target)
  details.value = await updateProfileDetails(uid, { onboarding_completed_at: new Date().toISOString() })
  writeUserItem(uid, 'onboarding', null)
  await router.replace(destination.value)
}

async function advance(action: 'next' | 'skip-referral' | 'skip-personalization' = 'next') {
  const uid = userId.value
  if (busy.value || sliding.value || !uid) return
  submitted.value = true
  error.value = ''
  if (action === 'skip-personalization') draft.consent = false
  else if (validationMessage.value) {
    await nextTick()
    content.value?.querySelector('[role="alert"]')?.scrollIntoView({ block: 'nearest' })
    return
  }
  if (draft.step === 1 && nameError.value) return
  if (draft.step === 8 && ageError.value) return
  if (draft.step === 9 && (heightError.value || weightError.value)) return

  busy.value = true
  try {
    switch (draft.step) {
      case 1:
        profile.value = await updateProfileCard(uid, { display_name: draft.name.trim() })
        break
      case 2:
        details.value = await updateProfileDetails(uid, { goals: [...draft.goals] })
        break
      case 5:
        details.value = await updateProfileDetails(uid, { meal_planning: draft.planning })
        break
      case 7:
        details.value = await updateProfileDetails(uid, { activity_level: draft.activity })
        break
      case 8:
        details.value = await updateProfileDetails(uid, {
          sex: draft.sex, age_years: age.value, country_code: draft.country, timezone: draft.timezone,
        })
        break
      case 9:
        await saveMeasurements(uid)
        break
      case 10:
        if (!appliedReferral.value) {
          if (action === 'skip-referral') draft.referral = ''
          else if (!(await useReferral())) return
        }
        break
      case 11:
        await saveLegalConsents()
        break
      case CONSENT_STEP:
        draft.plan = await preparePlan(draft.consent === true)
        break
      case COMPLETE_STEP:
        await finish(uid)
        return
    }
    draft.step += 1
  } catch (cause) {
    error.value = errorMessage(cause, 'Krok se nepodařilo uložit. Zkus to prosím znovu.')
  } finally {
    busy.value = false
  }
}

async function back() {
  if (busy.value || sliding.value) return
  if (draft.step > 1) {
    draft.step -= 1
    return
  }
  busy.value = true
  try {
    await signOut()
    await router.replace('/prihlaseni')
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="onboarding">
    <Transition
      :name="stepTransition"
      @before-enter="sliding = true"
      @after-enter="sliding = false"
      @enter-cancelled="sliding = false"
      @before-leave="deactivateStep"
    >
      <form :key="draft.step" class="onboarding__form" :class="{ 'onboarding--blue': blueScreen }" novalidate @submit.prevent="advance()">
        <header class="onboarding__header">
          <p class="text-body-sm-semibold">{{ complete ? 'Vše připraveno' : STEPS[draft.step - 1] }}</p>
          <p v-if="!complete" class="onboarding__muted text-body-xs" aria-hidden="true">{{ draft.step }} / {{ STEPS.length }}</p>
        </header>
        <div
          v-if="!complete"
          class="onboarding__progress"
          role="progressbar"
          aria-label="Průběh úvodního nastavení"
          aria-valuemin="0"
          :aria-valuemax="STEPS.length"
          :aria-valuenow="draft.step"
        >
          <span v-for="part in STEPS.length" :key="part" :class="{ 'is-filled': part <= draft.step }" />
        </div>

        <div ref="content" class="onboarding__scroll">
          <fieldset class="onboarding__content" :class="{ 'onboarding__content--centered': blueScreen }" :disabled="busy">
            <template v-if="draft.step === 1">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Jak ti máme říkat?</h1>
              <p class="onboarding__muted text-body-sm">Rádi tě poznáme. Stačí jméno nebo přezdívka.</p>
              <AppField v-model="draft.name" appearance="onboarding" label="Jméno nebo přezdívka" placeholder="Tvoje jméno"
                autocomplete="nickname" :maxlength="60" :error="submitted ? nameError : null" />
            </template>

            <template v-else-if="draft.step === 2">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Čeho chceš dosáhnout?</h1>
              <p class="onboarding__muted text-body-sm">Vyber 1 až 3 cíle. Z cílů týkajících se hmotnosti můžeš vybrat nejvýš jeden.</p>
              <OnboardingOption v-for="goal in GOALS" :key="goal.value" :label="goalLabels[goal.value] ?? goal.label"
                :model-value="draft.goals.includes(goal.value)" :disabled="goalDisabled(goal.value)"
                @update:model-value="toggleGoal(goal.value, $event)" />
            </template>

            <template v-else-if="draft.step === 3">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Skvělé! <br />První velký krok <br />máš za sebou.</h1>
              <p class="text-body-sm">Pomůžeme ti rozumět jídlu, pohybu i vlastnímu pokroku. Začneme jednoduše a další kroky zvládneme společně.</p>
            </template>

            <template v-else-if="draft.step === 4">
              <div class="onboarding__illustration"><img :src="habitsIllustration" alt="" width="220" height="190" /></div>
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Malé návyky. <br />Velké změny.</h1>
              <p class="text-body-sm">Každý malý krok se počítá. Pomůžeme ti vybudovat rutinu, která ti sedne — a oslavit pokrok po cestě.</p>
            </template>

            <template v-else-if="draft.step === 5">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Jak často plánuješ <br />jídlo dopředu?</h1>
              <p class="onboarding__muted text-body-sm">Vyber jednu možnost.</p>
              <OnboardingOption v-for="option in PLANNING" :key="option.value" kind="radio" name="planning" :value="option.value"
                :label="option.label" :model-value="draft.planning === option.value" @update:model-value="$event && (draft.planning = option.value)" />
            </template>

            <template v-else-if="draft.step === 6">
              <div class="onboarding__illustration"><img :src="calendarIllustration" alt="" width="220" height="190" /></div>
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">
                {{ draft.planning === 'never' || draft.planning === 'rarely' ? 'Najdi si svůj rytmus.' : 'Jsi pravidelný plánovač.' }}
              </h1>
              <p class="text-body-md">Pomůžeme ti plánování jídla zjednodušit a přidat do něj více chuti i rozmanitosti.</p>
            </template>

            <template v-else-if="draft.step === 7">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Jak aktivní je tvůj <br />běžný den?</h1>
              <p class="onboarding__muted text-body-sm">Nezapočítávej tréninky. Ty budeme sledovat zvlášť.</p>
              <OnboardingOption v-for="option in ACTIVITIES" :key="option.value" kind="radio" name="activity" :value="option.value"
                :label="option.value === 'sedentary' ? 'Málo aktivní' : option.label" :description="activityDescriptions[option.value]"
                show-description :model-value="draft.activity === option.value" @update:model-value="$event && (draft.activity = option.value)" />
            </template>

            <template v-else-if="draft.step === 8">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Řekni nám něco <br />o sobě.</h1>
              <p class="onboarding__muted text-body-sm">Pohlaví a věk použijeme pro odhad tvé energetické potřeby.</p>
              <OnboardingOption v-for="option in sexes" :key="option.value" kind="radio" name="sex" :value="option.value"
                :label="option.label" :model-value="draft.sex === option.value" @update:model-value="$event && (draft.sex = option.value)" />
              <AppField v-model="draft.age" appearance="onboarding" label="Kolik ti je let?"
                inputmode="numeric" :error="submitted ? ageError : null" />
              <AppField v-model="draft.country" appearance="onboarding" label="Kde žiješ?" autocomplete="country" :select-options="countries" />
            </template>

            <template v-else-if="draft.step === 9">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Ještě tvoje míry.</h1>
              <p class="onboarding__muted text-body-sm">Pomohou nám nastavit výchozí energetický cíl.</p>
              <AppField v-model="draft.height" appearance="onboarding" label="Jak jsi vysoký/á?" placeholder="180 cm"
                inputmode="decimal" :error="submitted ? heightError : null" />
              <AppField v-model="draft.weight" appearance="onboarding" label="Kolik vážíš?" placeholder="80 kg"
                inputmode="decimal" :error="submitted ? weightError : null" />
              <p class="onboarding__muted text-body-xs">Údaje můžeš později upravit v profilu.</p>
            </template>

            <template v-else-if="draft.step === 10">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Máš doporučovací <br />kód?</h1>
              <p class="onboarding__muted text-body-sm">{{ appliedReferral ? 'Doporučovací kód je uložený.' : 'Pokud ne, tento krok můžeš přeskočit.' }}</p>
              <AppField v-model="draft.referral" appearance="onboarding" label="Doporučovací kód" placeholder="Zadej kód"
                :maxlength="32" :disabled="!!appliedReferral" :error="error" />
              <AuthButton v-if="!appliedReferral" type="submit" label="Použít kód" :disabled="!draft.referral.trim()" :busy="busy" />
            </template>

            <template v-else-if="draft.step === 11">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Než dokončíš <br />registraci.</h1>
              <p class="onboarding__muted text-body-sm">Před dokončením registrace si přečti podmínky používání a informace o ochraně soukromí.</p>
              <AuthLegalLinks class="onboarding__legal" />
              <OnboardingOption v-model="draft.terms" label="Souhlasím s podmínkami používání" />
            </template>

            <template v-else-if="draft.step === CONSENT_STEP">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Tvoje data. <br />Tvoje rozhodnutí.</h1>
              <p class="onboarding__muted text-body-sm">Pro osobní doporučení potřebujeme tvůj výslovný souhlas se zpracováním údajů o těle a aktivitě.</p>
              <div class="onboarding__card">
                <h2 class="text-body-sm-semibold">K čemu údaje použijeme</h2>
                <p class="onboarding__muted text-body-sm">Věk, pohlaví, výšku, hmotnost a běžnou aktivitu použijeme k odhadu energie a makroživin.</p>
              </div>
              <OnboardingOption :model-value="draft.consent === true" label="Souhlasím s personalizací"
                description="Souhlas můžeš kdykoli změnit v nastavení účtu." show-description @update:model-value="draft.consent = $event ? true : null" />
              <AuthButton variant="secondary" :provider-icon="null" label="Pokračovat bez personalizace"
                :busy="busy" @click="advance('skip-personalization')" />
            </template>

            <template v-else-if="draft.plan">
              <h1 ref="heading" tabindex="-1" class="text-heading-sm-m">Účet je vytvořený!</h1>
              <p class="onboarding__muted text-body-sm">Gratulujeme. Tvoje cesta s Gym Decoded začíná právě teď.</p>
              <section class="onboarding__card" aria-labelledby="onboarding-plan-title">
                <h2 id="onboarding-plan-title" class="text-body-sm-semibold">Tvůj výchozí denní plán</h2>
                <p class="onboarding__energy text-heading-lg-m">{{ num(draft.plan.target.energy_kcal, 0) }}</p>
                <p class="onboarding__muted text-body-sm">kcal za den</p>
                <p v-if="draft.plan.goal" class="text-body-xs-semibold">{{ draft.plan.goal }}</p>
                <dl class="onboarding__macros">
                  <div v-for="macro in macros" :key="macro.key" class="onboarding__macro">
                    <dt class="text-body-sm"><img :src="macro.dot" alt="" width="10" height="10" />{{ macro.label }}</dt>
                    <dd class="text-body-sm-semibold">{{ grams(draft.plan.target[macro.key]) }}</dd>
                  </div>
                </dl>
                <p class="onboarding__muted text-body-xs">{{ draft.plan.note }}</p>
              </section>
            </template>

            <p v-if="submitted && validationMessage && !busy" class="danger-text text-body-xs" role="alert">{{ validationMessage }}</p>
            <p v-if="error && draft.step !== 10" class="danger-text text-body-xs" role="alert">{{ error }}</p>
          </fieldset>
        </div>

        <div class="onboarding__navigation">
          <button type="button" class="onboarding__back" aria-label="Zpět" :disabled="busy || sliding" @click="back">
            <img :src="blueScreen ? lightBackIcon : backIcon" alt="" width="20" height="20" />
          </button>
          <AuthButton v-if="draft.step === 10 && !appliedReferral" label="Pokračovat bez kódu" :busy="busy" :disabled="sliding" @click="advance('skip-referral')" />
          <AuthButton v-else type="submit" :variant="blueScreen ? 'inverse' : 'primary'" :busy="busy" :disabled="sliding"
            :label="complete ? 'Otevřít deník' : 'Pokračovat'" />
        </div>
      </form>
    </Transition>
  </main>
</template>

<style scoped>
.onboarding {
  --onboarding-gap: 20px;
  --onboarding-ink: var(--color-primary-900);
  --onboarding-muted: var(--color-neutral-muted);
  --onboarding-track: var(--color-neutral-main);
  --onboarding-filled: var(--color-primary-main);
  --onboarding-back: var(--color-neutral-100);
  display: grid;
  overflow: clip;
  background: var(--color-neutral-200);
}

.onboarding--blue {
  --onboarding-background: var(--color-primary-main);
  --onboarding-ink: var(--color-white);
  --onboarding-muted: var(--color-white);
  --onboarding-track: var(--color-primary-400);
  --onboarding-filled: var(--color-white);
  --onboarding-back: var(--color-primary-700);
  color: var(--color-white);
}

.onboarding__form {
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  gap: var(--onboarding-gap);
  width: 100%;
  min-width: 0;
  height: 100dvh;
  min-height: 300px;
  padding-block: var(--space-2xl) max(var(--space-xl), env(safe-area-inset-bottom));
  padding-inline: max(var(--space-xl), calc((100% - var(--desktop-content-width)) / 2));
  background: var(--onboarding-background, var(--color-neutral-200));
}

@media (prefers-reduced-motion: no-preference) {
  .onboarding-forward-enter-active,
  .onboarding-forward-leave-active,
  .onboarding-backward-enter-active,
  .onboarding-backward-leave-active {
    transition: transform 280ms cubic-bezier(.2, .75, .25, 1);
  }

  .onboarding-forward-enter-from,
  .onboarding-backward-leave-to {
    transform: translateX(100%);
  }

  .onboarding-forward-leave-to,
  .onboarding-backward-enter-from {
    transform: translateX(-100%);
  }
}

.onboarding__header {
  display: flex;
  flex: 0 0 24px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--onboarding-ink);
}

.onboarding__muted {
  color: var(--onboarding-muted);
}

.onboarding__progress {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3px;
  flex: 0 0 4px;
}

.onboarding__progress span {
  border-radius: var(--radius-full);
  background: var(--onboarding-track);
}

.onboarding__progress .is-filled {
  background: var(--onboarding-filled);
}

.onboarding__scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  /* Leave space for focus outlines without moving the content out of alignment. */
  margin: calc(-1 * var(--space-sm));
  padding: var(--space-sm);
  scroll-padding: var(--space-sm);
  overflow: auto;
  scrollbar-width: none;
}

.onboarding__content {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: var(--space-lg);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.onboarding__content--centered {
  margin-block: auto;
}

.onboarding__content h1:focus {
  outline: none;
}

.onboarding__illustration {
  display: grid;
  place-items: center;
  height: 220px;
}

.onboarding__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  color: var(--color-primary-900);
}

.onboarding__energy {
  color: var(--color-primary-main);
}

.onboarding__macros {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
}

.onboarding__macro,
.onboarding__macro dt {
  display: flex;
  align-items: center;
  gap: 12px;
}

.onboarding__macro {
  justify-content: space-between;
  min-height: 30px;
}

.onboarding__macro dt {
  color: var(--color-black-800);
}

.onboarding__macro dd {
  margin: 0;
}

.onboarding__legal :deep(.auth-legal__link) {
  flex: 1 1 0;
}

.onboarding__navigation {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}

.onboarding__navigation :deep(.auth-button),
.onboarding__content :deep(.auth-button) {
  min-width: 0;
  white-space: normal;
}

.onboarding__back {
  display: grid;
  flex: 0 0 48px;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--onboarding-back);
  cursor: pointer;
}

.onboarding__back:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.onboarding__back:focus-visible {
  outline: 2px solid var(--onboarding-filled);
  outline-offset: 2px;
}

@media (min-width: 768px) {
  .onboarding__content h1 br {
    display: none;
  }
}
</style>
