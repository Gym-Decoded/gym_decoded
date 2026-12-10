<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AppButton from '../../components/app/AppButton.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import FoodLibraryNav from '../../components/logging/FoodLibraryNav.vue'
import LoggingMealPicker from '../../components/logging/LoggingMealPicker.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import FoodImageCredit from '../../components/nutrition/FoodImageCredit.vue'
import { copyPreviousDiaryMeal, getDiaryDay, getFoodImages, getRecipeEntryPhotos, listMyFoods, type DiaryEntryItem } from '../../lib/api/diary'
import { addDays, formatDate } from '../../lib/dates'
import { num } from '../../lib/format'
import { numericNutrients, recipePortions } from '../../lib/recipes'
import { diaryRoute, logRoute, useLoggingContext } from '../../lib/logging-route'
import { useLoader, useMutation } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import { MEAL_LABELS, type MealType } from '../../lib/nutrition'
import { useSession } from '../../lib/session'

const route = useRoute()
const router = useRouter()
const { today, userId } = useSession()
const { day, meal: requestedMeal } = useLoggingContext()
const meal = ref<MealType | null>(requestedMeal.value)
const previousDay = computed(() => addDays(day.value, -1))
const foods = useLoader(() => listMyFoods(userId.value!))
const ownFoods = computed(() => (foods.data.value ?? []).map((food) => ({
  ...food, energy: numericNutrients(food.nutrients)['energy-kcal'],
})))
const previous = useLoader(() => getDiaryDay(previousDay.value))
const newFoodRoute = computed(() => logRoute('/zapis/vlastni-potravina', day.value, meal.value, {
  nazev: typeof route.query.nazev === 'string' ? route.query.nazev : undefined,
  kod: typeof route.query.kod === 'string' ? route.query.kod : undefined,
}))

const previousEntries = computed(() => {
  const data = previous.data.value
  if (!meal.value || data?.day !== previousDay.value) return []
  return data.meals[meal.value].items.flatMap((item) => item.type === 'group' ? item.entries : [item])
})
const previousFoodImages = useLoader(() => getFoodImages(previousEntries.value.map((entry) => entry.food_id)))
const previousRecipePhotos = useLoader(() => previousEntries.value.some((entry) => entry.source === 'recipe')
  ? getRecipeEntryPhotos(previousDay.value)
  : Promise.resolve(null))

function previousEntryPhoto(entry: DiaryEntryItem) {
  return entry.food_id == null ? previousRecipePhotos.data.value?.get(entry.id) : previousFoodImages.data.value?.get(entry.food_id)
}

watch(requestedMeal, (value) => { meal.value = value })
watch(previousDay, previous.reload, { immediate: true })
watch(previousEntries, () => {
  void previousFoodImages.reload()
  void previousRecipePhotos.reload()
})
void foods.reload()

const copy = useMutation(copyPreviousDiaryMeal, 'Jídlo se nepodařilo zkopírovat.')
const copying = computed(() => copy.state.value === 'pending')

async function copyToDiary() {
  const section = meal.value
  if (copying.value || !section) return
  const targetDay = day.value
  const owner = userId.value
  const sourceName = `${MEAL_LABELS[section]} · ${formatDate(previousDay.value)}`
  const logged = await copy.run(targetDay, section, sourceName)
  if (!logged || owner !== userId.value) return
  showNotification({ tone: 'success', title: 'Jídlo zkopírováno' })
  await router.push(diaryRoute(targetDay, today()))
}
</script>

<template>
  <div class="meals-page stack">
    <PageHeader title="Moje jídla" :back="diaryRoute(day, today())" back-label="Deník">
      <p class="muted text-body-sm">{{ day === today() ? 'Dnes' : formatDate(day) }}</p>
    </PageHeader>

    <FoodLibraryNav :day="day" :meal="meal" />
    <AppButton block :to="newFoodRoute"><AppIcon name="plus-16" /> Nové jídlo</AppButton>

    <div class="meals-sections">
      <section class="card meals-section" aria-labelledby="own-foods-title">
        <h2 id="own-foods-title" class="text-body-lg-semibold">Vlastní jídla a nápoje</h2>
        <PageState :loading="foods.loading.value" :error="foods.error.value" :empty="!ownFoods.length"
          empty-title="Zatím nemáš vlastní jídlo ani nápoj" @retry="foods.reload">
          <ul class="list-reset">
            <li v-for="food in ownFoods" :key="food.id" class="list-row meal-row">
              <RouterLink class="food-link" :aria-label="food.name" :aria-describedby="food.energy === undefined ? undefined : `food-energy-${food.id}`"
                :to="logRoute(`/zapis/potravina/${food.id}`, day, meal, { odkud: 'moje-jidla' })">
                <FoodImage :src="food.image_url" :size="48" />
                <span class="meal-copy">
                  <span class="meal-name text-body-sm-semibold">{{ food.name }}</span>
                  <span v-if="food.energy !== undefined" :id="`food-energy-${food.id}`" class="muted text-body-xs">{{ num(food.energy, 0) }} kcal / 100 {{ food.base_unit }}</span>
                </span>
              </RouterLink>
              <AppButton variant="text" :aria-label="`Upravit ${food.name}`" :to="logRoute(`/zapis/vlastni-potravina/${food.id}`, day, meal)">Upravit</AppButton>
            </li>
          </ul>
        </PageState>
      </section>

      <section class="card meals-section" aria-labelledby="previous-meal-title">
        <header class="stack-sm">
          <h2 id="previous-meal-title" class="text-body-lg-semibold">Zopakovat jídlo z předchozího dne</h2>
          <p class="muted text-body-sm">{{ formatDate(previousDay) }}</p>
        </header>
        <fieldset class="meal-picker" :disabled="copying">
          <legend class="visually-hidden">Část deníku</legend>
          <LoggingMealPicker v-model="meal" compact label="Část dne" selected-hint="" />
        </fieldset>
        <Transition name="previous-meal">
          <div v-if="meal" :key="meal" class="stack-sm">
            <PageState :loading="previous.loading.value" :error="previous.error.value" :empty="!previousEntries.length"
              :empty-title="`Žádný záznam · ${MEAL_LABELS[meal]}`" @retry="previous.reload">
              <ul class="list-reset">
                <li v-for="entry in previousEntries" :key="entry.id" class="list-row meal-row">
                  <FoodImage :src="previousEntryPhoto(entry)" :size="48" />
                  <span class="meal-copy">
                    <span class="meal-name text-body-sm-semibold">{{ entry.name }}</span>
                    <span v-if="entry.source !== 'quick_add'" class="muted text-body-xs">
                      {{ entry.source === 'recipe' ? recipePortions(entry.servings) : `${num(entry.amount)} ${entry.base_unit}` }}
                    </span>
                  </span>
                  <span class="meal-energy text-body-xs-semibold">{{ num(entry.energy_kcal, 0) }} kcal</span>
                </li>
              </ul>
              <AppButton block variant="secondary" class="meal-copy-button" :busy="copying" @click="copyToDiary">Zkopírovat do deníku</AppButton>
            </PageState>
          </div>
        </Transition>
        <p v-if="copy.error.value" role="alert" class="notice notice--error text-body-sm">{{ copy.error.value }}</p>
      </section>
    </div>
    <FoodImageCredit v-if="ownFoods.some((food) => food.image_url) || previousEntries.some((entry) => entry.food_id != null && previousFoodImages.data.value?.has(entry.food_id))" />
  </div>
</template>

<style scoped>
.meals-page {
  container-type: inline-size;
}

.meals-page > :deep(.page-header) {
  margin-bottom: 0;
}

.meals-sections {
  display: grid;
  gap: var(--space-lg);
  align-items: start;
}

.meals-section {
  min-width: 0;
  gap: var(--space-lg);
}

.meal-picker {
  min-width: 0;
  padding: 0;
  border: 0;
}

.meal-row {
  min-height: 68px;
}

.meal-row > .app-button {
  color: var(--color-primary-700);
}

.meal-copy {
  display: grid;
  gap: var(--space-xs);
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.meal-energy {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.meal-copy-button {
  margin-top: var(--space-md);
}

.food-link {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.food-link:hover .meal-name,
.food-link:focus-visible .meal-name {
  text-decoration: underline;
}

@container (min-width: 650px) {
  .meals-sections {
    grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .previous-meal-enter-active {
    transition: opacity 170ms ease-out, transform 170ms ease-out;
  }

  .previous-meal-enter-from {
    opacity: 0;
    transform: translateY(4px);
  }
}
</style>
