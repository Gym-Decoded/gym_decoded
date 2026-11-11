<script setup lang="ts">
import { useId } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import NutrientBar from './NutrientBar.vue'
import type { MacroDetailGroup } from './types'

const expanded = defineModel<boolean>('expanded', { default: false })

withDefaults(
  defineProps<{
    groups?: MacroDetailGroup[]
    showLabel?: string
    hideLabel?: string
    notice?: string
    unit?: string
  }>(),
  {
    groups: () => [
      {
        macro: 'protein',
        title: 'Bílkoviny',
        items: [
          { label: 'Živočišné bílkoviny', current: 32, goal: 100 },
          { label: 'Rostlinné bílkoviny', current: 19, goal: 59 },
        ],
      },
      {
        macro: 'carb',
        title: 'Sacharidy',
        items: [
          { label: 'Cukry', current: 24, goal: 50 },
          { label: 'Vláknina', current: 12, goal: 30 },
          { label: 'Škroby', current: 86, goal: 200 },
        ],
      },
      {
        macro: 'fat',
        title: 'Tuky',
        items: [
          { label: 'Nasycené mastné kyseliny', current: 6, goal: 20 },
          { label: 'Mononenasycené tuky', current: 10, goal: 35 },
          { label: 'Polynenasycené tuky', current: 6, goal: 25 },
        ],
      },
    ],
    showLabel: 'Podrobnosti maker',
    hideLabel: 'Skrýt podrobnosti',
    notice: 'U některých potravin nevedeme rozšiřující údaje. Podrobné součty proto mohou být neúplné. Berte to prosím v potaz.',
    unit: 'g',
  },
)

const panelId = useId()
</script>

<template>
  <div class="macro-details" :class="{ 'macro-details--expanded': expanded }">
    <button
      type="button"
      class="macro-details__toggle"
      :aria-expanded="expanded"
      :aria-controls="panelId"
      @click="expanded = !expanded"
    >
      <span class="macro-details__toggle-label text-body-xs-semibold">{{ expanded ? hideLabel : showLabel }}</span>
      <AppIcon name="arrow-sm" class="macro-details__arrow" />
    </button>
    <div v-show="expanded" :id="panelId" class="macro-details__panel">
      <template v-for="group in groups" :key="group.title">
        <p class="macro-details__group-title text-body-xs-semibold">{{ group.title }}</p>
        <div v-for="item in group.items" :key="item.label" class="macro-details__item">
          <div class="macro-details__item-row text-body-xs">
            <span class="macro-details__item-label">{{ item.label }}</span>
            <span class="macro-details__item-amount text-body-xs-semibold">
              {{ item.current }} / {{ item.goal }} {{ unit }}
            </span>
          </div>
          <NutrientBar :macro="group.macro" :current="item.current" :goal="item.goal" :label="item.label" />
        </div>
      </template>
      <div class="macro-details__notice" role="note">
        <span class="macro-details__notice-icon text-body-xs-semibold" aria-hidden="true">!</span>
        <p class="macro-details__notice-text text-body-xs">{{ notice }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.macro-details {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding-top: var(--space-md);
}

.macro-details__toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-md) 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-primary-800);
  cursor: pointer;
}

.macro-details__toggle:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.macro-details__arrow {
  color: var(--color-black-900);
}

.macro-details--expanded .macro-details__arrow {
  transform: rotate(180deg);
}

.macro-details__panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}

.macro-details__group-title {
  color: var(--color-black-800);
  text-transform: uppercase;
}

.macro-details__item {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.macro-details__item-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.macro-details__item-label {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-neutral-900);
}

.macro-details__item-amount {
  flex-shrink: 0;
  color: var(--color-black-800);
  white-space: nowrap;
}

.macro-details__notice {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
}

.macro-details__notice-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 10px;
  background: var(--color-primary-800);
  color: var(--color-white);
}

.macro-details__notice-text {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-neutral-900);
}
</style>
