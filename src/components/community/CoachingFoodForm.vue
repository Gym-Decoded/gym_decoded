<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppField from '../app/AppField.vue'
import { logCoachingFood } from '../../lib/api/coaching'
import { searchFoods, type Food } from '../../lib/api/diary'
import { parseDecimal } from '../../lib/format'
import { useAction, useMutation } from '../../lib/mutation'
import { MEAL_LABELS, MEALS, parseMeal } from '../../lib/nutrition'

const props = defineProps<{ relationshipId: string; day: string }>()
const emit = defineEmits<{ saved: []; rejected: [] }>()
const query = ref('')
const results = shallowRef<Food[] | null>(null)
const selected = shallowRef<Food | null>(null)
const quantity = ref('100')
const meal = ref('lunch')
const formError = ref('')
const mealOptions = MEALS.map((value) => ({ value, label: MEAL_LABELS[value] }))

watch(query, () => { results.value = null })

const search = useAction(async () => {
  const term = query.value.trim()
  results.value = null
  const foods = await searchFoods(term, null, 0)
  if (term === query.value.trim()) results.value = foods.filter((food) => food.owner_id === null)
}, 'Jídlo se nepodařilo vyhledat.')

function choose(food: Food) {
  selected.value = food
  results.value = null
}

const save = useMutation(logCoachingFood, 'Jídlo se nepodařilo zapsat.')

async function submit() {
  const amount = parseDecimal(quantity.value)
  const mealType = parseMeal(meal.value)
  if (!selected.value || !mealType || amount === null || amount < 0.01 || amount > 100_000) {
    formError.value = 'Vyber potravinu a zadej množství od 0,01 do 100 000.'
    return
  }
  formError.value = ''
  const result = await save.run(props.relationshipId, props.day, mealType, selected.value.id, amount)
  if (result !== undefined) emit('saved')
  else emit('rejected')
}
</script>

<template>
  <div class="stack">
    <form class="coaching-food-search" @submit.prevent="search.run()">
      <AppField v-model="query" label="Potravina" type="search" placeholder="Například banán" :disabled="save.state.value === 'pending'" required />
      <AppButton type="submit" variant="secondary" :disabled="!query.trim() || save.state.value === 'pending'" :busy="search.busy.value">Vyhledat</AppButton>
    </form>
    <p v-if="search.error.value" class="danger-text text-body-sm" role="alert">{{ search.error.value }}</p>
    <template v-if="results">
      <ul v-if="results.length" class="list-reset coaching-food-results">
        <li v-for="food in results" :key="food.id">
          <button type="button" class="coaching-food-option" :disabled="save.state.value === 'pending'" @click="choose(food)">
            <strong>{{ food.name }}</strong>
            <span v-if="food.brand" class="muted text-body-xs">{{ food.brand }}</span>
          </button>
        </li>
      </ul>
      <p v-else class="muted text-body-sm" role="status">V katalogu jsme nic nenašli.</p>
    </template>
    <form v-if="selected" class="stack-sm" @submit.prevent="submit">
      <p class="text-body-md-semibold">{{ selected.name }}</p>
      <AppField v-model="quantity" label="Množství" inputmode="decimal" :suffix="selected.base_unit" :disabled="save.state.value === 'pending'" required />
      <AppField v-model="meal" label="Část dne" :select-options="mealOptions" :disabled="save.state.value === 'pending'" />
      <p v-if="formError || save.error.value" class="danger-text text-body-sm" role="alert">{{ formError || save.error.value }}</p>
      <AppButton type="submit" :busy="save.state.value === 'pending'">Zapsat do jídelníčku</AppButton>
    </form>
  </div>
</template>

<style scoped>
.coaching-food-search {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-sm);
}

.coaching-food-search > :first-child {
  flex: 1 1 190px;
}

.coaching-food-results {
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-md);
}

.coaching-food-results li + li {
  border-top: 1px solid var(--color-divider);
}

.coaching-food-option {
  display: grid;
  width: 100%;
  min-height: 44px;
  padding: var(--space-sm) var(--space-md);
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.coaching-food-option:hover {
  background: var(--color-neutral-100);
}
</style>
