import { getConsents, getCurrentTarget, recordConsent, suggestTargets, type TargetInput } from '../../lib/api/settings'
import { todayIn } from '../../lib/dates'
import { num } from '../../lib/format'

/** The daily plan shown on the last onboarding step and applied when the user finishes. */
export interface Plan {
  target: TargetInput
  source: 'suggested' | 'existing' | 'manual'
  goal?: string
  note: string
}

const DEFAULT_TARGET: TargetInput = { energy_kcal: 2500, protein_g: 160, carbs_g: 285, fat_g: 80, water_ml: 2500 }
const GOAL_LABELS = { lose_weight: 'Hubnutí', gain_weight: 'Nabírání hmotnosti', maintain_weight: 'Udržování hmotnosti' }
const EDITABLE = 'Cíle můžeš kdykoli upravit.'

/**
 * Records the personalization choice and picks the plan: the server's suggestion with consent, otherwise the user's
 * manual target, the target typed into an older onboarding, or the defaults.
 */
export async function preparePlan(granted: boolean, timeZone: string, previousTarget: TargetInput | null): Promise<Plan> {
  const consents = await getConsents()
  if (!consents.some((event) => event.kind === 'personalization' && event.granted === granted)) {
    await recordConsent('personalization', granted, 'onboarding')
  }
  const suggested = granted ? await suggestTargets() : null
  if (suggested) {
    const { energy_kcal, protein_g, carbs_g, fat_g, water_ml = DEFAULT_TARGET.water_ml, basis, goal } = suggested
    return {
      source: 'suggested',
      target: { energy_kcal, protein_g, carbs_g, fat_g, water_ml },
      goal: goal ? GOAL_LABELS[goal] : undefined,
      note: basis
        ? `Odhad podle tvých údajů: ${basis.age} let, ${num(basis.height_cm)} cm a ${num(basis.weight_kg)} kg. ${EDITABLE}`
        : EDITABLE,
    }
  }
  const existing = await getCurrentTarget(todayIn(timeZone))
  if (existing?.source === 'manual') return { source: 'existing', target: existing, note: EDITABLE }
  if (previousTarget) return { source: 'manual', target: previousTarget, note: EDITABLE }
  return {
    source: 'manual',
    target: DEFAULT_TARGET,
    goal: GOAL_LABELS.maintain_weight,
    note: `Odhad podle výchozích údajů: 25 let, 180 cm a 80 kg. ${EDITABLE}`,
  }
}
