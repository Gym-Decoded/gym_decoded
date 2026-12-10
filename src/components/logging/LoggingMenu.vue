<script setup lang="ts">
import { useTemplateRef } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'
import LoggingDayPicker from './LoggingDayPicker.vue'
import LoggingMealPicker from './LoggingMealPicker.vue'
import type { MealType } from '../../lib/nutrition'

withDefaults(
  defineProps<{
    title?: string
    dayLabel: string
  }>(),
  {
    title: 'Co chceš zapsat?',
  },
)

const emit = defineEmits<{
  close: []
  prevDay: []
  nextDay: []
  today: []
  /** Manual food logging; only emitted once a meal is selected. */
  logFood: [meal: MealType]
  /** "Zapsat jídlo" was pressed without a selected meal. */
  mealRequired: []
  scanBarcode: [meal: MealType | null]
  voiceLog: [meal: MealType | null]
  scanFood: [meal: MealType | null]
  logWeight: []
  openSavedMeals: []
  logCalories: []
  startWorkout: []
}>()

const meal = defineModel<MealType | null>('meal', { default: null })
const mealPicker = useTemplateRef('mealPicker')

type MethodAction = 'scanBarcode' | 'voiceLog' | 'scanFood'
type OptionAction = 'logWeight' | 'openSavedMeals' | 'logCalories' | 'startWorkout'
interface Option {
  action: OptionAction
  label: string
  icon: IconName
  color: string
  /** Rendered icon width in px; natural size when omitted. */
  iconWidth?: number
}

const methods: { action: 'logFood' | MethodAction; label: string; icon: IconName; color: string }[] = [
  { action: 'logFood', label: 'Zapsat jídlo', icon: 'magnifying', color: 'var(--color-primary-main)' },
  { action: 'scanBarcode', label: 'Čárový kód', icon: 'barcode', color: 'var(--color-nutrient-carbs)' },
  { action: 'voiceLog', label: 'Hlasový zápis', icon: 'voice', color: 'var(--color-nutrient-fats)' },
  { action: 'scanFood', label: 'Skenovat jídlo', icon: 'burger', color: 'var(--color-nutrient-proteins)' },
]

const options: Option[] = [
  { action: 'logCalories', label: 'Přidat kalorie', icon: 'fire', color: 'var(--color-primary-main)' },
  { action: 'openSavedMeals', label: 'Moje jídla', icon: 'star', color: 'var(--color-nutrient-proteins)' },
]

const moreOptions: Option[] = [
  { action: 'logWeight', label: 'Váha', icon: 'scale', color: 'var(--color-nutrient-carbs)' },
  { action: 'startWorkout', label: 'Spustit silový trénink', icon: 'dumbbell', color: 'var(--color-nutrient-fats)', iconWidth: 28 },
]

function onMethod(action: 'logFood' | MethodAction) {
  if (action === 'logFood') {
    if (meal.value) emit('logFood', meal.value)
    else {
      emit('mealRequired')
      mealPicker.value?.focus()
    }
    return
  }
  // Separate emit calls keep the typed event signatures intact.
  if (action === 'scanBarcode') emit('scanBarcode', meal.value)
  else if (action === 'voiceLog') emit('voiceLog', meal.value)
  else emit('scanFood', meal.value)
}

function onOption(action: OptionAction) {
  if (action === 'logWeight') emit('logWeight')
  else if (action === 'openSavedMeals') emit('openSavedMeals')
  else if (action === 'logCalories') emit('logCalories')
  else emit('startWorkout')
}
</script>

<template>
  <section class="logging-menu" :aria-label="title">
    <div class="logging-menu__handle" data-sheet-handle aria-hidden="true">
      <span class="logging-menu__handle-bar" />
    </div>

    <LoggingDayPicker :label="dayLabel" @prev="emit('prevDay')" @next="emit('nextDay')" @today="emit('today')" />

    <header class="logging-menu__header">
      <h2 class="logging-menu__title text-body-lg-semibold">{{ title }}</h2>
      <button type="button" class="logging-menu__close" aria-label="Zavřít" @click="emit('close')">
        <AppIcon name="plus" />
      </button>
    </header>

    <LoggingMealPicker ref="mealPicker" v-model="meal" />

    <div class="logging-menu__methods">
      <button
        v-for="method in methods"
        :key="method.action"
        type="button"
        class="logging-menu__method"
        @click="onMethod(method.action)"
      >
        <span class="logging-menu__method-icon" :style="{ backgroundColor: method.color }">
          <AppIcon :name="method.icon" />
        </span>
        <span class="logging-menu__method-label text-body-sm-semibold">{{ method.label }}</span>
      </button>
    </div>

    <div v-for="(group, index) in [options, moreOptions]" :key="index" class="logging-menu__group">
      <h3 v-if="index === 1" class="logging-menu__group-title text-body-sm-semibold">Další možnosti</h3>
      <div class="logging-menu__options">
        <button
          v-for="option in group"
          :key="option.action"
          type="button"
          class="logging-menu__option"
          @click="onOption(option.action)"
        >
          <span class="logging-menu__option-icon" :style="{ color: option.color }">
            <AppIcon :name="option.icon" :width="option.iconWidth" />
          </span>
          <span class="logging-menu__option-label text-body-sm-semibold">{{ option.label }}</span>
          <AppIcon class="logging-menu__chevron" name="arrow-sm" />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.logging-menu__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.logging-menu__group-title {
  color: var(--color-neutral-muted);
}

.logging-menu {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  width: 100%;
  padding: var(--space-lg) var(--space-lg) 24px;
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: var(--color-neutral-100);
}

/* Padding (offset by negative margins) enlarges the drag area of the handle in a bottom sheet. */
.logging-menu__handle {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  justify-content: center;
  margin: calc(-1 * var(--space-lg)) calc(-1 * var(--space-lg)) -12px;
  padding: var(--space-lg) 0 12px;
  background: inherit;
  touch-action: none;
  cursor: grab;
}

.logging-menu__handle-bar {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--color-neutral-main);
}

.logging-menu__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.logging-menu__title {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-black-800);
}

.logging-menu__close {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-neutral-900);
  cursor: pointer;
}

.logging-menu__close :deep(.app-icon) {
  transform: rotate(45deg);
}

.logging-menu__methods {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-lg) 12px;
}

.logging-menu__method {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  height: 112px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-white);
  cursor: pointer;
}

.logging-menu__method-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 20px;
  color: var(--color-on-primary);
}

.logging-menu__method-label,
.logging-menu__option-label {
  color: var(--color-black-800);
}

.logging-menu__method-label {
  white-space: nowrap;
}

.logging-menu__options {
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.logging-menu__option {
  display: flex;
  align-items: center;
  gap: var(--space-lg);
  width: 100%;
  padding: var(--space-lg);
  border: 0;
  border-radius: var(--radius-lg);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.logging-menu__option-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 24px;
}

.logging-menu__option-label {
  flex: 1 0 0;
  min-width: 0;
}

/* arrow-sm points down; rotated it fills the 8x14 chevron slot. */
.logging-menu__chevron {
  margin: 3px -3px;
  color: var(--color-neutral-muted);
  transform: rotate(-90deg);
}
</style>
