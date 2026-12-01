<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import NutrientBar from './NutrientBar.vue'
import { isOverGoalThreshold, type Macro, type MacroDetailGroup, type MacroDetailItem } from './types'

const expanded = defineModel<boolean>('expanded', { default: false })

const props = withDefaults(
  defineProps<{
    groups?: MacroDetailGroup[]
    showLabel?: string
    hideLabel?: string
    notice?: string
    unit?: string
    /**
     * Macro order of the progress columns above. When set, each group is shown under its macro's column
     * and groups marked `fullWidth` follow below as full-width rows.
     */
    columns?: readonly Macro[]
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
    columns: undefined,
  },
)

const panelId = useId()
const topToggle = useTemplateRef('topToggle')

function closeFromBottom() {
  topToggle.value?.focus()
  expanded.value = false
}

// Column cells share one grid: items with the same index sit in the same row, so their bars line up
// even when one label wraps onto more lines.
const columnCells = computed(() =>
  (props.columns ?? []).flatMap((macro, column) =>
    props.groups
      .filter((g) => g.macro === macro && !g.fullWidth)
      .flatMap((g) => g.items)
      .map((item, row) => ({ macro, item, column: column + 1, row: row + 1 })),
  ),
)
const listGroups = computed(() => (props.columns ? props.groups.filter((g) => g.fullWidth) : props.groups))

function detailAmount({ current, goal }: MacroDetailItem) {
  return goal === null ? String(current) : `${current} / ${goal}`
}
</script>

<template>
  <div class="macro-details" :class="{ 'macro-details--expanded': expanded, 'macro-details--columns': columns }">
    <button
      ref="topToggle"
      type="button"
      class="macro-details__toggle"
      :aria-expanded="expanded"
      :aria-controls="panelId"
      @click="expanded = !expanded"
    >
      <span class="macro-details__toggle-label text-body-xs-semibold">{{ expanded ? hideLabel : showLabel }}</span>
      <AppIcon name="arrow-sm" class="macro-details__arrow" />
    </button>
    <Transition name="macro-details-slide">
      <div v-show="expanded" :id="panelId" class="macro-details__panel" :inert="!expanded">
        <div class="macro-details__clip">
          <div class="macro-details__content">
            <div v-if="columns" class="macro-details__columns" :style="{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }">
              <div
                v-for="cell in columnCells"
                :key="`${cell.macro}-${cell.item.label}`"
                class="macro-details__cell"
                :class="{ 'macro-details__item--over-goal': isOverGoalThreshold(cell.item.current, cell.item.goal) }"
                :data-macro="cell.macro"
                :style="{ gridColumn: cell.column, gridRow: cell.row }"
              >
                <span class="macro-details__item-label text-body-xs">{{ cell.item.label }}</span>
                <NutrientBar v-if="cell.item.goal !== null" class="macro-details__cell-bar" :macro="cell.macro" :current="cell.item.current" :goal="cell.item.goal" :label="cell.item.label" />
                <span class="macro-details__item-amount text-body-xs-semibold">{{ detailAmount(cell.item) }} {{ unit }}</span>
              </div>
            </div>
            <template v-for="group in listGroups" :key="group.title">
              <p class="macro-details__group-title text-body-xs-semibold">{{ group.title }}</p>
              <div
                v-for="item in group.items"
                :key="item.label"
                class="macro-details__item"
                :class="{ 'macro-details__item--over-goal': isOverGoalThreshold(item.current, item.goal) }"
              >
                <div class="macro-details__item-row text-body-xs">
                  <span class="macro-details__item-label">{{ item.label }}</span>
                  <span class="macro-details__item-amount text-body-xs-semibold">
                    {{ detailAmount(item) }} {{ unit }}
                  </span>
                </div>
                <NutrientBar v-if="item.goal !== null" :macro="group.macro" :current="item.current" :goal="item.goal" :label="item.label" />
              </div>
            </template>
            <slot name="additional" />
            <div class="macro-details__notice" role="note">
              <span class="macro-details__notice-icon text-body-xs-semibold" aria-hidden="true">!</span>
              <p class="macro-details__notice-text text-body-xs">{{ notice }}</p>
            </div>
            <button
              type="button"
              class="macro-details__toggle macro-details__toggle--bottom"
              :aria-expanded="expanded"
              :aria-controls="panelId"
              @click="closeFromBottom"
            >
              <span class="macro-details__toggle-label text-body-xs-semibold">{{ hideLabel }}</span>
              <AppIcon name="arrow-sm" class="macro-details__arrow" />
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.macro-details {
  --macro-details-transition: 280ms cubic-bezier(.2, .75, .25, 1);

  display: flex;
  flex-direction: column;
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
  transition: transform var(--macro-details-transition);
}

.macro-details--expanded .macro-details__arrow,
.macro-details__toggle--bottom .macro-details__arrow {
  transform: rotate(180deg);
}

.macro-details__panel {
  display: grid;
  grid-template-rows: 1fr;
}

.macro-details-slide-enter-active,
.macro-details-slide-leave-active {
  transition: grid-template-rows var(--macro-details-transition);
}

.macro-details-slide-enter-from,
.macro-details-slide-leave-to {
  grid-template-rows: 0fr;
}

.macro-details__clip {
  min-height: 0;
}

.macro-details-slide-enter-active .macro-details__clip,
.macro-details-slide-leave-active .macro-details__clip {
  overflow: clip;
}

.macro-details__content {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  padding-top: var(--space-md);
}

@media (prefers-reduced-motion: reduce) {
  .macro-details__arrow,
  .macro-details-slide-enter-active,
  .macro-details-slide-leave-active {
    transition: none;
  }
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

.macro-details__columns {
  display: grid;
  gap: var(--space-lg);
}

/* Bottom-aligned so a wrapped label grows upwards and the bars of one row stay level. */
.macro-details__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-sm);
  min-width: 0;
  text-align: center;
}

.macro-details__cell .macro-details__item-label {
  flex: none;
}

/* Fills its column like the macro bars above (same 3-column grid and gap), so it grows with the screen. */
.macro-details__cell-bar {
  width: 100%;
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

.macro-details__item--over-goal :is(.macro-details__item-label, .macro-details__item-amount) {
  color: var(--color-state-danger-strong);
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
