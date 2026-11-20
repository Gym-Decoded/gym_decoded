<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../base/AppIcon.vue'
import MyMealsQuickLog from '../nutrition/MyMealsQuickLog.vue'
import FoodSelectorRow from './FoodSelectorRow.vue'
import { SAMPLE_ITEMS, type FoodSelectorItem, type FoodSelectorType } from './logging'

const props = withDefaults(
  defineProps<{
    title?: string
    /** Selected meal context, e.g. "Snídaně". */
    mealLabel?: string
    dayLabel?: string
    /** Frequently logged items; defaults to the Figma sample list of the active type. */
    items?: FoodSelectorItem[]
    /** Overrides the derived portion label ("1 porce · 150 g"). */
    portionLabel?: string
    submitLabel?: string
    footnote?: string
  }>(),
  {
    title: 'Přidat do deníku',
    mealLabel: 'Vyber část dne',
    dayLabel: 'Dnes, 7. 11.',
    items: undefined,
    portionLabel: undefined,
    submitLabel: 'Zapsat vybrané',
    footnote: 'Energetické hodnoty jsou ukázkové.',
  },
)

const emit = defineEmits<{
  back: []
  compose: []
  moreMethods: []
  submit: [selectedIds: string[], portions: number]
}>()

const type = defineModel<FoodSelectorType>('type', { default: 'food' })
const search = defineModel<string>('search', { default: '' })
const selected = defineModel<string[]>('selected', { default: () => ['greek-yogurt'] })
const portions = defineModel<number>('portions', { default: 1 })

const TABS: { value: FoodSelectorType; label: string }[] = [
  { value: 'food', label: 'Jídlo' },
  { value: 'drink', label: 'Pití' },
]

const visibleItems = computed(() => props.items ?? SAMPLE_ITEMS[type.value])
const searchPlaceholder = computed(() => (type.value === 'drink' ? 'Hledat nápoj…' : 'Hledat potravinu…'))

// Czech plural for 1 / 2–4 / 5+ (porce/porce/porcí, sklenice/sklenice/sklenic).
function plural(count: number, one: string, few: string, many: string) {
  if (count === 1) return one
  return count >= 2 && count <= 4 ? few : many
}

const resolvedPortionLabel = computed(() => {
  if (props.portionLabel) return props.portionLabel
  const n = portions.value
  return type.value === 'drink'
    ? `${n} ${plural(n, 'sklenice', 'sklenice', 'sklenic')} · ${n * 250} ml`
    : `${n} ${plural(n, 'porce', 'porce', 'porcí')} · ${n * 150} g`
})

function setSelected(id: string, value: boolean) {
  const others = selected.value.filter((item) => item !== id)
  selected.value = value ? [...others, id] : others
}

function changePortions(delta: 1 | -1) {
  portions.value = Math.max(1, portions.value + delta)
}
</script>

<template>
  <section class="food-drink-selector" :aria-label="title">
    <header class="food-drink-selector__header">
      <button type="button" class="food-drink-selector__back" aria-label="Zpět" @click="emit('back')">
        <AppIcon name="arrow-sm" />
      </button>
      <h2 class="food-drink-selector__title text-body-lg-semibold">{{ title }}</h2>
    </header>

    <p class="food-drink-selector__context text-body-xs">
      <span>{{ mealLabel }}</span>
      <span aria-hidden="true">·</span>
      <span>{{ dayLabel }}</span>
    </p>

    <div class="food-drink-selector__tabs" role="tablist" aria-label="Typ položky">
      <button
        v-for="tab in TABS"
        :key="tab.value"
        type="button"
        role="tab"
        class="food-drink-selector__tab text-body-sm-semibold"
        :class="{ 'food-drink-selector__tab--active': type === tab.value }"
        :aria-selected="type === tab.value"
        @click="type = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <label class="food-drink-selector__search">
      <AppIcon name="magnifying" />
      <input
        v-model="search"
        class="food-drink-selector__search-input text-body-sm"
        type="search"
        :placeholder="searchPlaceholder"
        :aria-label="searchPlaceholder"
      />
    </label>

    <MyMealsQuickLog
      v-if="type === 'food'"
      @compose="emit('compose')"
      @more-methods="emit('moreMethods')"
    />

    <h3 class="food-drink-selector__section-title text-body-md-semibold">Často zapisované</h3>
    <div class="food-drink-selector__list">
      <FoodSelectorRow
        v-for="item in visibleItems"
        :key="item.id"
        :food-name="item.name"
        :portion-and-energy="item.detail"
        :selected="selected.includes(item.id)"
        @update:selected="setSelected(item.id, $event)"
      />
    </div>

    <div class="food-drink-selector__portion">
      <p class="food-drink-selector__portion-title text-body-sm-semibold">Velikost porce</p>
      <div class="food-drink-selector__quantity">
        <button
          type="button"
          class="food-drink-selector__stepper text-body-sm-semibold"
          aria-label="Ubrat porci"
          :disabled="portions <= 1"
          @click="changePortions(-1)"
        >
          −
        </button>
        <span class="food-drink-selector__portion-value text-body-sm-semibold" aria-live="polite">
          {{ resolvedPortionLabel }}
        </span>
        <button
          type="button"
          class="food-drink-selector__stepper food-drink-selector__stepper--plus text-body-sm-semibold"
          aria-label="Přidat porci"
          @click="changePortions(1)"
        >
          ＋
        </button>
      </div>
    </div>

    <div class="food-drink-selector__spacer" />

    <button
      type="button"
      class="food-drink-selector__submit text-body-sm-semibold"
      @click="emit('submit', [...selected], portions)"
    >
      {{ submitLabel }}
    </button>
    <p class="food-drink-selector__footnote text-body-xs">{{ footnote }}</p>
  </section>
</template>

<style scoped>
.food-drink-selector {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: 100%;
  height: 100%;
  padding: var(--space-lg);
  overflow-y: auto;
  background: var(--color-neutral-100);
}

.food-drink-selector__header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.food-drink-selector__back {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-neutral-200);
  color: var(--color-primary-800);
  cursor: pointer;
}

/* arrow-sm points down; rotated it occupies the 8x14 slot from Figma. */
.food-drink-selector__back :deep(.app-icon) {
  margin: 3px -3px;
  transform: rotate(90deg);
}

.food-drink-selector__title,
.food-drink-selector__section-title,
.food-drink-selector__portion-title,
.food-drink-selector__portion-value {
  color: var(--color-black-800);
  white-space: nowrap;
}

.food-drink-selector__context {
  display: flex;
  gap: var(--space-md);
  color: var(--color-neutral-muted);
  white-space: nowrap;
}

.food-drink-selector__tabs {
  display: flex;
  gap: var(--space-md);
}

.food-drink-selector__tab {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
  color: var(--color-primary-800);
  white-space: nowrap;
  cursor: pointer;
}

.food-drink-selector__tab--active {
  background: var(--color-primary-main);
  color: var(--color-white);
}

.food-drink-selector__search {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-200);
  color: var(--color-black-900);
  cursor: text;
}

.food-drink-selector__search:focus-within {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.food-drink-selector__search-input {
  flex: 1 1 0;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--color-black-800);
  appearance: none;
}

.food-drink-selector__search-input::placeholder {
  color: var(--color-neutral-900);
  opacity: 1;
}

.food-drink-selector__search-input::-webkit-search-cancel-button {
  display: none;
}

.food-drink-selector__list {
  display: flex;
  flex-direction: column;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
}

.food-drink-selector__portion {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-200);
}

.food-drink-selector__quantity {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}

.food-drink-selector__stepper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-lg);
  background: var(--color-neutral-200);
  color: var(--color-primary-800);
  cursor: pointer;
}

.food-drink-selector__stepper:disabled {
  cursor: default;
}

.food-drink-selector__stepper--plus {
  font-weight: 700;
}

.food-drink-selector__spacer {
  flex: 1 0 0;
  min-height: 0;
}

.food-drink-selector__submit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-primary-main);
  color: var(--color-white);
  white-space: nowrap;
  cursor: pointer;
}

.food-drink-selector__back:focus-visible,
.food-drink-selector__tab:focus-visible,
.food-drink-selector__stepper:focus-visible,
.food-drink-selector__submit:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.food-drink-selector__footnote {
  color: var(--color-neutral-muted);
  white-space: nowrap;
}
</style>
