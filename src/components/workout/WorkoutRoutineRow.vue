<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import { DEFAULT_REST_OPTIONS, DEFAULT_SETS_OPTIONS, withValue } from './workout'

const props = withDefaults(
  defineProps<{
    name?: string
    /** Read-only overview (Figma list mode "Přehled") – plain values without selects. */
    readonly?: boolean
    setsOptions?: number[]
    restOptions?: number[]
  }>(),
  {
    name: 'Dřep',
    readonly: false,
    setsOptions: () => DEFAULT_SETS_OPTIONS,
    restOptions: () => DEFAULT_REST_OPTIONS,
  },
)

const sets = defineModel<number>('sets', { default: 3 })
const restSeconds = defineModel<number>('restSeconds', { default: 90 })
const emit = defineEmits<{ remove: [] }>()

const setsOptionList = computed(() => withValue(props.setsOptions, sets.value))
const restOptionList = computed(() => withValue(props.restOptions, restSeconds.value))
</script>

<template>
  <div class="workout-routine-row">
    <p class="workout-routine-row__name text-body-md-semibold">{{ name }}</p>

    <template v-if="readonly">
      <p class="workout-routine-row__cell workout-routine-row__cell--sets text-body-md-semibold">
        <span class="visually-hidden">Série: </span>{{ sets }}
      </p>
      <p class="workout-routine-row__cell workout-routine-row__cell--rest text-body-md-semibold">
        <span class="visually-hidden">Pauza: </span>{{ restSeconds }} s
      </p>
    </template>

    <template v-else>
      <span class="workout-routine-row__cell workout-routine-row__cell--sets workout-routine-row__field">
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
        <select
          v-model.number="restSeconds"
          class="workout-routine-row__select text-body-md-semibold"
          :aria-label="`Pauza – ${name}`"
        >
          <option v-for="option in restOptionList" :key="option" :value="option">{{ option }} s</option>
        </select>
        <AppIcon name="arrow-sm" class="workout-routine-row__arrow" />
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
  flex: 1 1 0;
  min-width: 0;
  color: var(--color-black-800);
  overflow-wrap: anywhere;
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
</style>
