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
      <h3 :id="titleId" class="meal-section__title text-body-md-semibold">{{ heading }}</h3>
      <p class="meal-section__total text-body-sm-semibold">{{ totalKcal }} kcal</p>
    </div>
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
    <p v-if="items.length === 0" class="meal-section__empty text-body-sm">{{ emptyHint ?? config.hint }}</p>
    <button
      type="button"
      class="meal-section__add text-body-sm-semibold"
      :aria-label="`${addLabel}: ${heading}`"
      @click="emit('add', meal)"
    >
      + {{ addLabel }}
    </button>
  </section>
</template>

<style scoped>
.meal-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.meal-section__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.meal-section__icon {
  color: var(--color-black-900);
}

.meal-section__title {
  flex: 1 0 0;
  min-width: 0;
  color: var(--color-black-800);
}

.meal-section__total {
  flex-shrink: 0;
  color: var(--color-neutral-900);
  white-space: nowrap;
}

.meal-section__empty {
  color: var(--color-neutral-muted);
}

.meal-section__add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
  color: var(--color-primary-800);
  cursor: pointer;
}
</style>
