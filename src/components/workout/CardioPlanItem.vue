<script setup lang="ts">
import { computed, watch, watchEffect } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import AppField from '../app/AppField.vue'
import CardioModeToggle from './CardioModeToggle.vue'
import { CARDIO_FIELDS, cardioSummary, formatOptional, useCardioFields, type CardioMode, type CardioTargets } from './cardio'

withDefaults(
  defineProps<{
    name: string
    /** Read-only overview: one summary line instead of the inputs. */
    readonly?: boolean
  }>(),
  { readonly: false },
)

const targets = defineModel<CardioTargets>('targets', { required: true })
/** True while a field holds a value that cannot be saved. */
const invalid = defineModel<boolean>('invalid', { default: false })
const emit = defineEmits<{ remove: [] }>()

const { keys, fields, parsed, errors, invalid: fieldsInvalid } = useCardioFields({
  duration: targets.value.target_duration_seconds ? String(Math.round(targets.value.target_duration_seconds / 60)) : '',
  speed: formatOptional(targets.value.target_speed_kmh),
  incline: formatOptional(targets.value.target_incline_pct),
  level: formatOptional(targets.value.target_level),
})

watchEffect(() => {
  invalid.value = fieldsInvalid.value
})

// Each valid field is written through; an invalid one keeps the last saved value and shows its error.
watch(parsed, (p) => {
  const next = { ...targets.value }
  if (p.duration !== undefined) next.target_duration_seconds = p.duration == null ? null : p.duration * 60
  if (p.speed !== undefined) next.target_speed_kmh = p.speed
  if (p.incline !== undefined) next.target_incline_pct = p.incline
  if (p.level !== undefined) next.target_level = p.level
  targets.value = next
})

function setMode(mode: CardioMode) {
  targets.value = { ...targets.value, cardio_mode: mode }
}

const summary = computed(() => cardioSummary(targets.value))
</script>

<template>
  <article class="cardio-plan-item" :aria-label="`Kardio – ${name}`">
    <div class="cardio-plan-item__head">
      <span class="cardio-plan-item__badge text-body-xs-semibold">Kardio</span>
      <p class="cardio-plan-item__name text-body-md-semibold">{{ name }}</p>
      <button
        v-if="!readonly"
        type="button"
        class="cardio-plan-item__remove"
        :aria-label="`Odebrat cvik ${name}`"
        title="Odebrat cvik"
        @click="emit('remove')"
      >
        <AppIcon name="close-20" />
      </button>
    </div>

    <p v-if="readonly" class="cardio-plan-item__summary text-body-sm">{{ summary }}</p>

    <template v-else>
      <CardioModeToggle :model-value="targets.cardio_mode" :label="`Měření – ${name}`" @update:model-value="setMode" />
      <div class="cardio-plan-item__fields">
        <AppField
          v-for="key in keys"
          :key="key"
          v-model="fields[key]"
          :label="CARDIO_FIELDS[key].label"
          :inputmode="CARDIO_FIELDS[key].inputmode"
          :suffix="CARDIO_FIELDS[key].suffix"
          :error="errors[key]"
        />
      </div>
      <p class="cardio-plan-item__hint text-body-xs">
        {{ targets.cardio_mode === 'timer' ? 'Časovač odpočítá zadanou dobu.' : 'Stopky měří, jak dlouho cvičíš.' }}
        Všechno je nepovinné – druh měření, dobu i parametry můžeš doplnit nebo změnit při spuštění.
      </p>
    </template>
  </article>
</template>

<style scoped>
.cardio-plan-item {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px var(--space-lg) var(--space-lg);
  border-bottom: 1px solid var(--color-neutral-300);
  background: var(--color-white);
}

.cardio-plan-item__head {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.cardio-plan-item__badge {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  background: #ffefe0;
  color: #a24a00;
}

:root[data-theme='dark'] .cardio-plan-item__badge {
  background: #3a2b1b;
  color: #e9b478;
}

.cardio-plan-item__name {
  flex: 1 1 0;
  min-width: 0;
  color: var(--color-black-800);
  overflow-wrap: anywhere;
}

.cardio-plan-item__summary {
  color: var(--color-neutral-900);
}

.cardio-plan-item__remove {
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-state-danger-strong);
  cursor: pointer;
}

.cardio-plan-item__remove:hover {
  background: var(--color-neutral-100);
}

.cardio-plan-item__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.cardio-plan-item__hint {
  color: var(--color-neutral-strong);
}
</style>
