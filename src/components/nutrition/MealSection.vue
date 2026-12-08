<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import type { IconName } from '../base/icons'
import FoodItemRow from './FoodItemRow.vue'
import type { FoodItemState, MealItem } from './types'
import { MEAL_LABELS, type MealType } from '../../lib/nutrition'

const props = withDefaults(
  defineProps<{
    meal: MealType
    items: MealItem[]
    /** Overrides the default Czech meal name. */
    title?: string
    /** Overrides the empty-state question shown when no food is logged. */
    emptyHint?: string
    addLabel?: string
    /** Label of the per-row edit action; rows offer only "Smazat" when omitted. */
    editLabel?: string
  }>(),
  {
    title: undefined,
    emptyHint: undefined,
    addLabel: 'Přidat jídlo',
    editLabel: undefined,
  },
)

const emit = defineEmits<{ add: [meal: MealType]; delete: [item: MealItem]; edit: [item: MealItem] }>()

const MEAL_SECTIONS: Record<MealType, { icon: IconName; hint: string }> = {
  breakfast: { icon: 'breakfast-inactive', hint: 'Co si dáš ke snídani?' },
  lunch: { icon: 'burger-inactive', hint: 'Co si dáš k obědu?' },
  dinner: { icon: 'turkey-inactive', hint: 'Co si dáš k večeři?' },
  snack: { icon: 'snack-inactive', hint: 'Co si dáš ke svačině?' },
}

const titleId = useId()
const rowStates = ref<Record<string, FoodItemState>>({})

const config = computed(() => MEAL_SECTIONS[props.meal])
const heading = computed(() => props.title ?? MEAL_LABELS[props.meal])
const rowState = (item: MealItem) => rowStates.value[String(item.id)] ?? 'default'
const totalKcal = computed(() => Math.round(props.items.reduce((sum, item) => sum + item.kcal, 0)))

function setRowState(item: MealItem, state: FoodItemState) {
  // Only one row at a time reveals its delete button.
  if (state === 'swipe') {
    for (const [key, value] of Object.entries(rowStates.value)) {
      if (value === 'swipe') rowStates.value[key] = 'default'
    }
  }
  rowStates.value[String(item.id)] = state
}
</script>

<template>
  <section class="meal-section" :class="`meal-section--${meal}`" :aria-labelledby="titleId">
    <div class="meal-section__header">
      <AppIcon :name="config.icon" class="meal-section__icon" />
      <div class="meal-section__heading">
        <h3 :id="titleId" class="meal-section__title text-body-md-semibold">{{ heading }}</h3>
        <p class="meal-section__total text-body-xs">{{ totalKcal }} kcal</p>
      </div>
      <button
        type="button"
        class="meal-section__add pill-button text-body-sm-semibold"
        :aria-label="`${addLabel}: ${heading}`"
        @click="emit('add', meal)"
      >
        + {{ addLabel }}
      </button>
    </div>
    <div v-if="items.length" class="meal-section__items">
      <FoodItemRow
        v-for="item in items"
        :key="item.id"
        :food-name="item.name"
        :image-url="item.imageUrl"
        :portion="item.portion"
        :kcal="item.kcal"
        :state="rowState(item)"
        :edit-label="editLabel"
        :detail-to="item.detailTo"
        @update:state="setRowState(item, $event)"
        @delete="emit('delete', item)"
        @edit="emit('edit', item)"
      />
    </div>
    <p v-else class="meal-section__empty text-body-sm">{{ emptyHint ?? config.hint }}</p>
  </section>
</template>

<style scoped>
.meal-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.meal-section__header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.meal-section__icon {
  flex-shrink: 0;
  color: var(--color-primary-main);
}

.meal-section__heading {
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.meal-section__title {
  color: var(--color-black-800);
  font-weight: var(--font-weight-bold);
  overflow-wrap: anywhere;
}

.meal-section__total {
  color: var(--color-neutral-strong);
  white-space: nowrap;
}

.meal-section__items {
  display: flex;
  flex-direction: column;
  margin: 0 calc(-1 * var(--space-md));
  border-top: 1px solid var(--color-divider);
}

.meal-section__empty {
  color: var(--color-neutral-muted);
}
</style>
