<script setup lang="ts">
import proteinDot from '../../assets/onboarding/protein.svg'
import carbsDot from '../../assets/onboarding/carbs.svg'
import fatDot from '../../assets/onboarding/fat.svg'
import { grams, num } from '../../lib/format'
import type { Plan } from './plan'

defineProps<{ plan: Plan }>()

const macros = [
  { key: 'protein_g', label: 'Protein', dot: proteinDot },
  { key: 'carbs_g', label: 'Sacharidy', dot: carbsDot },
  { key: 'fat_g', label: 'Tuky', dot: fatDot },
] as const
</script>

<template>
  <section class="onboarding-plan" aria-labelledby="onboarding-plan-title">
    <h2 id="onboarding-plan-title" class="text-body-sm-semibold">Tvůj výchozí denní plán</h2>
    <p class="onboarding-plan__energy text-heading-lg-m">{{ num(plan.target.energy_kcal, 0) }}</p>
    <p class="onboarding-plan__muted text-body-sm">kcal za den</p>
    <p v-if="plan.goal" class="text-body-xs-semibold">{{ plan.goal }}</p>
    <dl class="onboarding-plan__macros">
      <div v-for="macro in macros" :key="macro.key" class="onboarding-plan__macro">
        <dt class="text-body-sm"><img :src="macro.dot" alt="" width="10" height="10" />{{ macro.label }}</dt>
        <dd class="text-body-sm-semibold">{{ grams(plan.target[macro.key]) }}</dd>
      </div>
    </dl>
    <p class="onboarding-plan__muted text-body-xs">{{ plan.note }}</p>
  </section>
</template>

<style scoped>
.onboarding-plan__energy {
  color: var(--color-primary-main);
}

.onboarding-plan__muted {
  color: var(--onboarding-muted);
}

.onboarding-plan__macros {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
}

.onboarding-plan__macro,
.onboarding-plan__macro dt {
  display: flex;
  align-items: center;
  gap: 12px;
}

.onboarding-plan__macro {
  justify-content: space-between;
  min-height: 30px;
}

.onboarding-plan__macro dt {
  color: var(--color-black-800);
}

.onboarding-plan__macro dd {
  margin: 0;
}
</style>
