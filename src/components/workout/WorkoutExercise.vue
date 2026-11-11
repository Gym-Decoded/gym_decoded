<script setup lang="ts">
import { computed, useId } from 'vue'
import AppIcon from '../base/AppIcon.vue'

const props = withDefaults(
  defineProps<{
    name?: string
    prescription?: string
    showSummary?: boolean
    /** Shows the sets / rest selects for editing the prescription. */
    editablePrescription?: boolean
    showRestRow?: boolean
    /** Rest lengths the rest row cycles through (and the rest select offers). */
    restOptions?: number[]
    setsOptions?: number[]
  }>(),
  {
    name: 'Dřep',
    prescription: '3 série · 10 opakování',
    showSummary: true,
    editablePrescription: false,
    showRestRow: true,
    restOptions: () => [60, 90, 120],
    setsOptions: () => Array.from({ length: 10 }, (_, i) => i + 1),
  },
)

const restSeconds = defineModel<number>('restSeconds', { default: 90 })
const sets = defineModel<number>('sets', { default: 3 })

const id = useId()

function cycleRest() {
  const options = props.restOptions
  if (!options.length) return
  const index = options.indexOf(restSeconds.value)
  restSeconds.value = options[(index + 1) % options.length]!
}

const restOptionList = computed(() =>
  props.restOptions.includes(restSeconds.value)
    ? props.restOptions
    : [...props.restOptions, restSeconds.value].sort((a, b) => a - b),
)
</script>

<template>
  <article class="workout-exercise" :aria-labelledby="`${id}-name`">
    <div class="workout-exercise__heading">
      <AppIcon name="dumbbell-inactive" class="workout-exercise__icon" />
      <h3 :id="`${id}-name`" class="workout-exercise__name text-body-sm-semibold">{{ name }}</h3>
    </div>

    <p v-if="showSummary" class="workout-exercise__summary text-body-xs">{{ prescription }}</p>

    <div v-if="editablePrescription" class="workout-exercise__controls">
      <label class="workout-exercise__field">
        <span class="workout-exercise__field-label text-body-xs">Série</span>
        <span class="workout-exercise__field-control">
          <select v-model.number="sets" class="workout-exercise__select text-body-md-semibold">
            <option v-for="option in setsOptions" :key="option" :value="option">{{ option }}</option>
          </select>
          <AppIcon name="arrow-sm" class="workout-exercise__select-arrow" />
        </span>
      </label>
      <label class="workout-exercise__field">
        <span class="workout-exercise__field-label text-body-xs">Pauza</span>
        <span class="workout-exercise__field-control">
          <select v-model.number="restSeconds" class="workout-exercise__select text-body-md-semibold">
            <option v-for="option in restOptionList" :key="option" :value="option">{{ option }} s</option>
          </select>
          <AppIcon name="arrow-sm" class="workout-exercise__select-arrow" />
        </span>
      </label>
    </div>

    <button
      v-if="showRestRow"
      type="button"
      class="workout-exercise__rest text-body-xs-semibold"
      @click="cycleRest"
    >
      <span class="workout-exercise__rest-label">Pauza · {{ restSeconds }} s</span>
      <AppIcon name="arrow-sm" class="workout-exercise__rest-arrow" />
    </button>
  </article>
</template>

<style scoped>
.workout-exercise {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.workout-exercise__heading {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.workout-exercise__icon {
  color: var(--color-neutral-muted);
}

.workout-exercise__name {
  color: var(--color-black-800);
}

.workout-exercise__summary {
  color: var(--color-neutral-muted);
}

.workout-exercise__controls {
  display: flex;
  gap: 12px;
}

.workout-exercise__field {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: var(--space-md);
  min-width: 0;
  padding: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
}

.workout-exercise__field:focus-within {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.workout-exercise__field-label {
  color: var(--color-neutral-900);
}

.workout-exercise__field-control {
  position: relative;
  display: flex;
  align-items: center;
}

.workout-exercise__select {
  width: 100%;
  min-width: 0;
  padding: 0 22px 0 0;
  border: 0;
  background: transparent;
  color: var(--color-black-800);
  appearance: none;
  cursor: pointer;
}

.workout-exercise__select:focus {
  outline: none;
}

.workout-exercise__select-arrow {
  position: absolute;
  right: 0;
  color: var(--color-black-900);
  pointer-events: none;
}

.workout-exercise__rest {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary-800);
  text-align: left;
  cursor: pointer;
}

.workout-exercise__rest:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.workout-exercise__rest-label {
  flex: 1 1 0;
  min-width: 0;
}

.workout-exercise__rest-arrow {
  margin-inline: -3px;
  transform: rotate(-90deg);
}
</style>
