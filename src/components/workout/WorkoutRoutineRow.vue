<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import WorkoutMuscleIcon from './WorkoutMuscleIcon.vue'
import { DEFAULT_SETS_OPTIONS, REST_MAX_SECONDS, restLabel, withValue } from './workout'

const props = withDefaults(
  defineProps<{
    name: string
    muscleGroup?: string
    /** Read-only overview (Figma list mode "Přehled") – plain values without selects. */
    readonly?: boolean
    setsOptions?: number[]
  }>(),
  {
    readonly: false,
    setsOptions: () => DEFAULT_SETS_OPTIONS,
  },
)

const sets = defineModel<number>('sets', { default: 3 })
const restSeconds = defineModel<number>('restSeconds', { default: 90 })
const emit = defineEmits<{ remove: [] }>()

const setsOptionList = computed(() => withValue(props.setsOptions, sets.value))

// The rest is typed in seconds; an empty field means a manual rest (0 s, no timer in the session).
const restText = ref(restSeconds.value === 0 ? '' : String(restSeconds.value))
watch(restSeconds, (value) => (restText.value = value === 0 ? '' : String(value)))

function commitRest() {
  const trimmed = restText.value.trim()
  const parsed = /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed === '' ? 0 : null
  const value = parsed == null ? restSeconds.value : Math.min(REST_MAX_SECONDS, parsed)
  restSeconds.value = value
  restText.value = value === 0 ? '' : String(value)
}
</script>

<template>
  <div class="workout-routine-row" :class="{ 'workout-routine-row--readonly': readonly }">
    <div class="workout-routine-row__name text-body-md-semibold">
      <WorkoutMuscleIcon class="workout-routine-row__icon" :muscle-group="muscleGroup" />
      <span>{{ name }}</span>
    </div>

    <template v-if="readonly">
      <p class="workout-routine-row__cell workout-routine-row__cell--sets text-body-md-semibold">
        <span class="visually-hidden">Série: </span>{{ sets }}
      </p>
      <p class="workout-routine-row__cell workout-routine-row__cell--rest text-body-md-semibold">
        <span class="visually-hidden">Pauza: </span>{{ restLabel(restSeconds) }}
      </p>
    </template>

    <template v-else>
      <span class="workout-routine-row__cell workout-routine-row__cell--sets workout-routine-row__field">
        <span class="workout-routine-row__caption text-body-xs-semibold" aria-hidden="true">Série</span>
        <select
          v-model.number="sets"
          class="workout-routine-row__select text-body-md-semibold"
          :aria-label="`Série – ${name}`"
        >
          <option v-for="option in setsOptionList" :key="option" :value="option">{{ option }}</option>
        </select>
        <AppIcon name="arrow-sm" class="workout-routine-row__arrow" />
      </span>
      <span class="workout-routine-row__cell workout-routine-row__cell--rest workout-routine-row__field">
        <span class="workout-routine-row__caption text-body-xs-semibold" aria-hidden="true">Pauza</span>
        <input
          v-model="restText"
          class="workout-routine-row__input text-body-md-semibold"
          inputmode="numeric"
          placeholder="vlastní"
          :aria-label="`Pauza – ${name}`"
          @change="commitRest"
          @keydown.enter.prevent="commitRest"
        />
        <span v-if="restText" class="workout-routine-row__unit text-body-md-semibold" aria-hidden="true">s</span>
      </span>
      <button
        type="button"
        class="workout-routine-row__remove"
        :aria-label="`Odebrat cvik ${name}`"
        title="Odebrat cvik"
        @click="emit('remove')"
      >
        <AppIcon name="close-20" />
      </button>
    </template>
  </div>
</template>

<style scoped>
.workout-routine-row {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 9px var(--space-lg) var(--space-md);
  border-bottom: 1px solid var(--color-neutral-300);
}

.workout-routine-row__name {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  color: var(--color-black-800);
  overflow-wrap: anywhere;
}

.workout-routine-row__icon {
  --workout-muscle-size: var(--space-2xl);
}

.workout-routine-row__name > span {
  min-width: 0;
}

.workout-routine-row__cell {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  height: 44px;
  padding-inline: var(--space-md);
  border-radius: var(--radius-md);
  color: var(--color-black-800);
}

.workout-routine-row__cell--sets {
  width: 72px;
  margin-left: var(--space-sm);
}

.workout-routine-row__cell--rest {
  width: 93px;
  margin-left: 6px;
}

.workout-routine-row__field {
  padding: 0;
  background: var(--color-neutral-200);
}

.workout-routine-row__caption {
  display: none;
}

.workout-routine-row__field:focus-within {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.workout-routine-row__select {
  width: 100%;
  height: 100%;
  min-width: 0;
  padding: 0 30px 0 var(--space-md);
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--color-black-800);
  appearance: none;
  cursor: pointer;
}

.workout-routine-row__select:focus {
  outline: none;
}

.workout-routine-row__input {
  width: 100%;
  height: 100%;
  min-width: 0;
  padding: 0 4px 0 var(--space-md);
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--color-black-800);
}

.workout-routine-row__input:focus {
  outline: none;
}

.workout-routine-row__input::placeholder {
  color: var(--color-neutral-strong);
  font-size: 13px;
  font-weight: var(--font-weight-regular);
}

.workout-routine-row__unit {
  padding-right: var(--space-md);
  color: var(--color-black-800);
}

.workout-routine-row__arrow {
  position: absolute;
  right: var(--space-md);
  color: var(--color-black-900);
  pointer-events: none;
}

.workout-routine-row__remove {
  display: grid;
  flex: 0 0 var(--workout-exercise-remove-size, 44px);
  place-items: center;
  height: var(--workout-exercise-remove-size, 44px);
  margin-left: var(--workout-exercise-remove-gap, 6px);
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-state-danger-strong);
  cursor: pointer;
}

.workout-routine-row__remove:hover {
  background: var(--color-neutral-100);
}

.workout-routine-row__remove:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}

@container workout-list (width < 340px) {
  .workout-routine-row--readonly .workout-routine-row__icon {
    display: none;
  }
}

@container workout-order (width < 360px) {
  .workout-routine-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) var(--workout-exercise-remove-size);
    grid-template-areas: 'name name remove' 'sets rest rest';
    gap: var(--space-sm) var(--space-md);
    padding-inline: var(--space-sm) var(--space-md);
  }

  .workout-routine-row__name { grid-area: name; }
  .workout-routine-row__remove { grid-area: remove; margin-left: 0; }
  .workout-routine-row__cell--sets { grid-area: sets; }
  .workout-routine-row__cell--rest { grid-area: rest; }

  .workout-routine-row__field {
    width: auto;
    margin: 20px 0 0;
  }

  .workout-routine-row__caption {
    position: absolute;
    bottom: calc(100% + var(--space-sm));
    left: var(--space-md);
    display: block;
    color: var(--color-primary-800);
  }
}
</style>
