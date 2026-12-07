<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppField from '../components/app/AppField.vue'
import AuthButton from '../components/auth/AuthButton.vue'
import AuthLegalLinks from '../components/auth/AuthLegalLinks.vue'
import OnboardingFrame from '../components/onboarding/OnboardingFrame.vue'
import OnboardingOption from '../components/onboarding/OnboardingOption.vue'
import OnboardingPlan from '../components/onboarding/OnboardingPlan.vue'
import OnboardingProgress from '../components/onboarding/OnboardingProgress.vue'
import { isWeightGoal, loadDraft, saveDraft, weightGoalCount, type StepId } from '../components/onboarding/draft'
import { preparePlan } from '../components/onboarding/plan'
import habitsIllustration from '../assets/onboarding/habits.svg'
import calendarIllustration from '../assets/onboarding/calendar.svg'
import { addWeight, deleteWeight, updateWeight } from '../lib/api/diary'
import { acceptCurrentLegalDocuments, completeOnboarding } from '../lib/api/settings'
import { todayIn } from '../lib/dates'
import { errorMessage } from '../lib/errors'
import { parseDecimal } from '../lib/format'
import { ACTIVITIES, COUNTRIES, GOALS, MAX_GOALS, PLANNING, SEXES, type Activity, type Goal } from '../lib/profileOptions'
import { safeRedirect } from '../lib/redirect'
import { applyProfileWrite, redeemReferral, signOut, updateProfile, useSession } from '../lib/session'
import { ageError, heightError, weightError } from '../lib/validation'

type Action = 'next' | 'skip-referral' | 'skip-personalization'

interface Step {
  id: StepId
  title: string
  /** `\n` breaks the heading on narrow screens. */
  heading: string
  lead?: string
  illustration?: string
  /** Illustrated interstitial on the primary colour. */
  blue?: boolean
  /** Summary shown in an alert when the step cannot be submitted yet. */
  validate?: () => string
  /** Whether a field shows its own error, which blocks the step without a summary. */
  invalid?: () => boolean
  /** Persists the step's answers; `false` keeps the user on the step. */
  save?: (action: Action, uid: string) => Promise<boolean | void>
}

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
const sexes = [...SEXES].reverse()

const route = useRoute()
const router = useRouter()
const { userId, profile, details } = useSession()
const destination = computed(() => {
  const target = safeRedirect(route.query.redirect)
  return router.resolve(target).path === '/uvod' ? '/denik' : target
})
const appliedReferral = computed(() => details.value?.referral_code)
const error = ref('')

const STEPS: Step[] = [
  {
    id: 'name',
    title: 'Vítej',
    heading: 'Jak ti máme říkat?',
    lead: 'Rádi tě poznáme. Stačí jméno nebo přezdívka.',
    invalid: () => Boolean(nameError.value),
    save: () => updateProfile({ profile: { display_name: draft.name.trim() } }),
  },
  {
    id: 'goals',
    title: 'Tvoje cíle',
    heading: 'Čeho chceš dosáhnout?',
    lead: 'Vyber 1 až 3 cíle. Z cílů týkajících se hmotnosti můžeš vybrat nejvýš jeden.',
    validate: () => {
      if (weightGoalCount(draft.goals) > 1) return 'Vyber nejvýš jeden cíl týkající se hmotnosti.'
      return !draft.goals.length || draft.goals.length > MAX_GOALS ? 'Vyber alespoň 1 a nejvýše 3 cíle.' : ''
    },
    save: () => updateProfile({ details: { goals: [...draft.goals] } }),
  },
  {
    id: 'first-step',
    title: 'První krok',
    blue: true,
    heading: 'Skvělé!\nPrvní velký krok\nmáš za sebou.',
    lead: 'Pomůžeme ti rozumět jídlu, pohybu i vlastnímu pokroku. Začneme jednoduše a další kroky zvládneme společně.',
  },
  {
    id: 'habits',
    title: 'Malé návyky',
    blue: true,
    illustration: habitsIllustration,
    heading: 'Malé návyky.\nVelké změny.',
    lead: 'Každý malý krok se počítá. Pomůžeme ti vybudovat rutinu, která ti sedne — a oslavit pokrok po cestě.',
  },
  {
    id: 'planning',
    title: 'Plánování jídla',
    heading: 'Jak často plánuješ\njídlo dopředu?',
    lead: 'Vyber jednu možnost.',
    validate: () => draft.planning === null ? 'Vyber, jak často plánuješ jídla.' : '',
    save: () => updateProfile({ details: { meal_planning: draft.planning } }),
  },
  {
    id: 'rhythm',
    title: 'Tvůj styl',
    blue: true,
    illustration: calendarIllustration,
    get heading() {
      return draft.planning === 'never' || draft.planning === 'rarely' ? 'Najdi si svůj rytmus.' : 'Jsi pravidelný plánovač.'
    },
  },
  {
    id: 'activity',
    title: 'Denní aktivita',
    heading: 'Jak aktivní je tvůj\nběžný den?',
    lead: 'Nezapočítávej tréninky. Ty budeme sledovat zvlášť.',
    validate: () => draft.activity === null ? 'Vyber jednu úroveň aktivity.' : '',
    save: () => updateProfile({ details: { activity_level: draft.activity } }),
  },
  {
    id: 'about',
    title: 'O tobě',
    heading: 'Řekni nám něco\no sobě.',
    lead: 'Pohlaví a věk použijeme pro odhad tvé energetické potřeby.',
    validate: () => draft.sex === null ? 'Vyber pohlaví pro výpočet energetické potřeby.' : '',
    invalid: () => Boolean(fieldErrors.value.age),
    save: () => updateProfile({
      details: { sex: draft.sex, age_years: parseDecimal(draft.age), country_code: draft.country, timezone: draft.timezone },
    }),
  },
  {
    id: 'measurements',
    title: 'Tvoje míry',
    heading: 'Ještě tvoje míry.',
    lead: 'Pomohou nám nastavit výchozí energetický cíl.',
    invalid: () => Boolean(fieldErrors.value.height || fieldErrors.value.weight),
    save: saveMeasurements,
  },
  {
    id: 'referral',
    title: 'Doporučení',
    heading: 'Máš doporučovací\nkód?',
    get lead() {
      return appliedReferral.value ? 'Doporučovací kód je uložený.' : 'Pokud ne, tento krok můžeš přeskočit.'
    },
    save: async (action) => {
      if (appliedReferral.value) return
      if (action === 'skip-referral') draft.referral = ''
      else return useReferral()
    },
  },
  {
    id: 'terms',
    title: 'Podmínky',
    heading: 'Než dokončíš\nregistraci.',
    lead: 'Před dokončením registrace si přečti podmínky používání a informace o ochraně soukromí.',
    validate: () => !draft.terms ? 'Pro pokračování potvrď podmínky používání.' : '',
    save: () => acceptCurrentLegalDocuments('onboarding'),
  },
  {
    id: 'consent',
    title: 'Tvoje data',
    heading: 'Tvoje data.\nTvoje rozhodnutí.',
    lead: 'Pro osobní doporučení potřebujeme tvůj výslovný souhlas se zpracováním údajů o těle a aktivitě.',
    validate: () => draft.consent === null ? 'Potvrď souhlas, nebo pokračuj bez personalizace.' : '',
    save: async () => {
      draft.plan = await preparePlan(draft.consent === true, draft.timezone, draft.previousTarget)
    },
  },
  {
    id: 'complete',
    title: 'Vše připraveno',
    heading: 'Účet je vytvořený!',
    lead: 'Gratulujeme. Tvoje cesta s Gym Decoded začíná právě teď.',
    save: (_, uid) => finish(uid),
  },
]
/** The completion screen is not counted in the progress bar. */
const COUNTED_STEPS = STEPS.length - 1

const draft = reactive(loadDraft(userId.value ?? undefined, profile.value, details.value, STEPS.map((s) => s.id)))
const nameError = computed(() => !draft.name.trim() ? 'Doplň jméno nebo přezdívku.' : null)
const fieldErrors = computed(() => ({ age: ageError(draft.age), height: heightError(draft.height), weight: weightError(draft.weight) }))

const index = computed(() => STEPS.findIndex((s) => s.id === draft.stepId))
const step = computed(() => STEPS[index.value]!)
const complete = computed(() => step.value.id === 'complete')
const validationMessage = computed(() => step.value.validate?.() ?? '')
const validationAlert = useTemplateRef<HTMLElement>('validationAlert')
const busy = ref(false)
const sliding = ref(false)
const stepChanged = ref(false)
const stepTransition = ref('onboarding-forward')
const submitted = ref(false)

onMounted(() => {
  if (details.value?.onboarding_completed_at) void router.replace(destination.value)
})

watch(draft, (value) => saveDraft(userId.value ?? undefined, value), { deep: true })
watch(index, (current, previous) => {
  stepTransition.value = current > previous ? 'onboarding-forward' : 'onboarding-backward'
  stepChanged.value = true
  submitted.value = false
  error.value = ''
}, { flush: 'sync' })

function goalDisabled(goal: Goal) {
  return !draft.goals.includes(goal) && (draft.goals.length >= MAX_GOALS || (isWeightGoal(goal) && weightGoalCount(draft.goals) > 0))
}

function toggleGoal(goal: Goal, checked: boolean) {
  if (!checked) draft.goals = draft.goals.filter((value) => value !== goal)
  else if (!draft.goals.includes(goal) && !goalDisabled(goal)) draft.goals.push(goal)
}

async function saveMeasurements() {
  await updateProfile({ details: { height_cm: parseDecimal(draft.height) } })
  const weight = parseDecimal(draft.weight)
  if (weight === null) {
    if (draft.weightEntryId !== null) await deleteWeight(draft.weightEntryId)
    draft.weightEntryId = null
    return
  }
  const day = todayIn(draft.timezone)
  const entry = draft.weightEntryId === null
    ? await addWeight(draft.weightRequestId, day, weight)
    : await updateWeight(draft.weightEntryId, day, weight)
  if (entry.weight_kg !== weight && draft.weightEntryId === null) {
    await updateWeight(entry.id, day, weight)
  }
  draft.weightEntryId = entry.id
}

async function useReferral(): Promise<boolean> {
  const code = draft.referral.trim()
  if (!code) return false
  if (!(await redeemReferral(code))) {
    error.value = 'Doporučovací kód není platný. Oprav ho nebo pokračuj bez kódu.'
    return false
  }
  draft.referral = details.value?.referral_code ?? code.toUpperCase()
  return true
}

async function finish(uid: string) {
  const plan = draft.plan
  if (!plan) {
    draft.stepId = 'consent'
    return
  }
  const target = plan.source === 'existing' ? null : { source: plan.source, target: plan.target }
  await applyProfileWrite(async () => ({ details: await completeOnboarding(todayIn(draft.timezone), target) }))
  saveDraft(uid, null)
  await router.replace(destination.value)
}

function deactivateStep(element: Element) {
  if (!(element instanceof HTMLElement)) return
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
}

async function advance(action: Action = 'next') {
  const uid = userId.value
  if (busy.value || sliding.value || !uid) return
  submitted.value = true
  error.value = ''
  if (action === 'skip-personalization') draft.consent = false
  else if (validationMessage.value) {
    await nextTick()
    validationAlert.value?.scrollIntoView({ block: 'nearest' })
    return
  }
  const current = step.value
  if (current.invalid?.()) return

  const next = STEPS[index.value + 1]
  busy.value = true
  try {
    if ((await current.save?.(action, uid)) === false) return
    if (next) draft.stepId = next.id
  } catch (cause) {
    error.value = errorMessage(cause, 'Krok se nepodařilo uložit. Zkus to prosím znovu.')
  } finally {
    busy.value = false
  }
}

async function back() {
  if (busy.value || sliding.value) return
  if (index.value > 0) {
    draft.stepId = STEPS[index.value - 1]!.id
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
    <OnboardingProgress
      class="onboarding__progress"
      :title="step.title"
      :position="complete ? null : index + 1"
      :total="COUNTED_STEPS"
      :blue="step.blue"
    />
    <Transition
      :name="stepTransition"
      @before-enter="sliding = true"
      @after-enter="sliding = false"
      @enter-cancelled="sliding = false"
      @before-leave="deactivateStep"
    >
      <OnboardingFrame
        :key="draft.stepId"
        :heading="step.heading"
        :lead="step.lead"
        :illustration="step.illustration"
        :blue="step.blue"
        :busy="busy"
        :sliding="sliding"
        :focus-heading="stepChanged"
        @submit="advance()"
        @back="back"
      >
        <AppField v-if="step.id === 'name'" v-model="draft.name" appearance="onboarding" label="Jméno nebo přezdívka" placeholder="Tvoje jméno"
          autocomplete="nickname" :maxlength="60" :error="submitted ? nameError : null" />

        <template v-else-if="step.id === 'goals'">
          <OnboardingOption v-for="goal in GOALS" :key="goal.value" :label="goalLabels[goal.value] ?? goal.label"
            :model-value="draft.goals.includes(goal.value)" :disabled="goalDisabled(goal.value)"
            @update:model-value="toggleGoal(goal.value, $event)" />
        </template>

        <template v-else-if="step.id === 'planning'">
          <OnboardingOption v-for="option in PLANNING" :key="option.value" kind="radio" name="planning" :value="option.value"
            :label="option.label" :model-value="draft.planning === option.value" @update:model-value="$event && (draft.planning = option.value)" />
        </template>

        <p v-else-if="step.id === 'rhythm'" class="text-body-md">Pomůžeme ti plánování jídla zjednodušit a přidat do něj více chuti i rozmanitosti.</p>

        <template v-else-if="step.id === 'activity'">
          <OnboardingOption v-for="option in ACTIVITIES" :key="option.value" kind="radio" name="activity" :value="option.value"
            :label="option.value === 'sedentary' ? 'Málo aktivní' : option.label" :description="activityDescriptions[option.value]"
            show-description :model-value="draft.activity === option.value" @update:model-value="$event && (draft.activity = option.value)" />
        </template>

        <template v-else-if="step.id === 'about'">
          <OnboardingOption v-for="option in sexes" :key="option.value" kind="radio" name="sex" :value="option.value"
            :label="option.label" :model-value="draft.sex === option.value" @update:model-value="$event && (draft.sex = option.value)" />
          <AppField v-model="draft.age" appearance="onboarding" label="Kolik ti je let?" placeholder="30 let"
            inputmode="numeric" :error="submitted ? fieldErrors.age : null" />
          <AppField v-model="draft.country" appearance="onboarding" label="Kde žiješ?" autocomplete="country" :select-options="COUNTRIES" />
        </template>

        <template v-else-if="step.id === 'measurements'">
          <AppField v-model="draft.height" appearance="onboarding" label="Jak jsi vysoký/á?" placeholder="180 cm"
            inputmode="decimal" :error="submitted ? fieldErrors.height : null" />
          <AppField v-model="draft.weight" appearance="onboarding" label="Kolik vážíš?" placeholder="80 kg"
            inputmode="decimal" :error="submitted ? fieldErrors.weight : null" />
          <p class="onboarding__muted text-body-xs">Údaje můžeš později upravit v profilu.</p>
        </template>

        <template v-else-if="step.id === 'referral'">
          <AppField v-model="draft.referral" appearance="onboarding" label="Doporučovací kód" placeholder="Zadej kód"
            :maxlength="32" :disabled="!!appliedReferral" :error="error" />
          <AuthButton v-if="!appliedReferral" type="submit" label="Použít kód" :disabled="!draft.referral.trim()" :busy="busy" />
        </template>

        <template v-else-if="step.id === 'terms'">
          <AuthLegalLinks class="onboarding__legal" />
          <OnboardingOption v-model="draft.terms" label="Souhlasím s podmínkami používání" />
        </template>

        <template v-else-if="step.id === 'consent'">
          <div class="onboarding__card">
            <h2 class="text-body-sm-semibold">K čemu údaje použijeme</h2>
            <p class="onboarding__muted text-body-sm">Věk, pohlaví, výšku, hmotnost a běžnou aktivitu použijeme k odhadu energie a makroživin.</p>
          </div>
          <OnboardingOption :model-value="draft.consent === true" label="Souhlasím s personalizací"
            description="Souhlas můžeš kdykoli změnit v nastavení účtu." show-description @update:model-value="draft.consent = $event ? true : null" />
          <AuthButton variant="secondary" :provider-icon="null" label="Pokračovat bez personalizace"
            :busy="busy" @click="advance('skip-personalization')" />
        </template>

        <OnboardingPlan v-else-if="complete && draft.plan" class="onboarding__card" :plan="draft.plan" />

        <p v-if="submitted && validationMessage && !busy" ref="validationAlert" class="danger-text text-body-xs" role="alert">{{ validationMessage }}</p>
        <p v-if="error && step.id !== 'referral'" class="danger-text text-body-xs" role="alert">{{ error }}</p>

        <template #actions>
          <AuthButton v-if="step.id === 'referral' && !appliedReferral" label="Pokračovat bez kódu" :busy="busy" :disabled="sliding" @click="advance('skip-referral')" />
          <AuthButton v-else type="submit" :variant="step.blue ? 'inverse' : 'primary'" :busy="busy" :disabled="sliding"
            :label="complete ? 'Otevřít deník' : 'Pokračovat'" />
        </template>
      </OnboardingFrame>
    </Transition>
  </main>
</template>

<style scoped>
.onboarding {
  display: grid;
  overflow: clip;
  background: var(--color-neutral-200);
}

/* Shares the grid cell with the sliding steps and matches OnboardingFrame's padding. */
.onboarding__progress {
  z-index: 1;
  grid-area: 1 / 1;
  align-self: start;
  padding-top: var(--space-2xl);
  padding-inline: max(var(--space-xl), calc((100% - var(--desktop-content-width)) / 2));
  pointer-events: none;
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

.onboarding__muted {
  color: var(--onboarding-muted);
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

.onboarding__legal :deep(.auth-legal__link) {
  flex: 1 1 0;
}
</style>
