import type { TargetInput } from '../../lib/api/settings'
import { parseDecimal } from '../../lib/format'
import type { Activity, Goal, Planning, Sex } from '../../lib/profileOptions'
import { browserTimeZone, type Profile, type ProfileDetails } from '../../lib/session'
import { newRequestId, readUserItem, writeUserItem } from '../../lib/storage'
import type { Plan } from './plan'

export type StepId =
  | 'name' | 'goals' | 'first-step' | 'habits' | 'planning' | 'rhythm' | 'activity' | 'about' | 'measurements'
  | 'referral' | 'terms' | 'consent' | 'complete'

const DRAFT_KEY = 'onboarding'
const DRAFT_VERSION = 3

/** Answers of an unfinished onboarding, kept in the user's storage until it is completed. */
export interface Draft {
  version: typeof DRAFT_VERSION
  stepId: StepId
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

type SavedDraft = Omit<Partial<Draft>, 'version'> & { version?: number; step?: number; target?: Record<keyof TargetInput, string> }

const WEIGHT_GOALS = new Set<Goal>(['lose_weight', 'maintain_weight', 'gain_weight'])

export const isWeightGoal = (goal: Goal) => WEIGHT_GOALS.has(goal)
export const weightGoalCount = (goals: Goal[]) => goals.filter(isWeightGoal).length

function newDraft(profile: Profile | null, details: ProfileDetails | null): Draft {
  return {
    version: DRAFT_VERSION, stepId: 'name',
    name: profile?.display_name ?? '',
    goals: [...(details?.goals ?? [])],
    activity: details?.activity_level ?? null,
    planning: details?.meal_planning ?? null,
    sex: details?.sex ?? null,
    age: details?.age_years?.toString() ?? '',
    country: details?.country_code ?? 'CZ',
    height: details?.height_cm?.toString() ?? '',
    weight: '', timezone: browserTimeZone(), weightRequestId: newRequestId(), weightEntryId: null,
    referral: details?.referral_code ?? '',
    terms: Boolean(details?.terms_accepted_at),
    consent: details?.personalization_consent ? true : null,
    plan: null, previousTarget: null,
  }
}

/** The manual target typed into the first, five-step form, when it is still a valid target. */
function legacyTarget(target: Record<keyof TargetInput, string>): TargetInput | null {
  const [energy, protein, carbs, fat, water] = [target.energy_kcal, target.protein_g, target.carbs_g, target.fat_g, target.water_ml]
    .map((value) => parseDecimal(value))
  if (energy == null || energy < 800 || energy > 6000) return null
  if ([protein, carbs, fat, water].some((value) => value == null || value < 0)) return null
  return {
    energy_kcal: Math.round(energy), protein_g: Math.round(protein!), carbs_g: Math.round(carbs!),
    fat_g: Math.round(fat!), water_ml: Math.round(water!),
  }
}

/**
 * The user's unfinished onboarding, or a new draft prefilled from the profile. Drafts of older versions keep their
 * answers; `order` is the step order, which version 2 stored as a 1-based position.
 */
export function loadDraft(uid: string | undefined, profile: Profile | null, details: ProfileDetails | null, order: readonly StepId[]): Draft {
  const draft = newDraft(profile, details)
  const saved = readUserItem<SavedDraft>(uid, DRAFT_KEY)
  if (saved?.version === DRAFT_VERSION) {
    Object.assign(draft, saved)
  } else if (saved?.version === 2) {
    const { step, ...answers } = saved
    Object.assign(draft, answers, { version: DRAFT_VERSION, stepId: order[(step ?? 1) - 1] ?? 'name' })
  } else if (saved) {
    const { target, step, ...answers } = saved
    Object.assign(draft, answers, { version: DRAFT_VERSION, stepId: 'name' })
    if (step !== undefined && step >= 3 && saved.consent !== null && target) draft.previousTarget = legacyTarget(target)
  }

  if (!order.includes(draft.stepId)) draft.stepId = 'name'
  if (draft.stepId === 'complete' && !draft.plan) draft.stepId = 'consent'
  if (details?.referral_code) draft.referral = details.referral_code
  if (order.indexOf(draft.stepId) > order.indexOf('goals') && weightGoalCount(draft.goals) > 1) draft.stepId = 'goals'
  return draft
}

export function saveDraft(uid: string | undefined, draft: Draft | null) {
  writeUserItem(uid, DRAFT_KEY, draft)
}
