<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import FoodLibraryNav from '../../components/logging/FoodLibraryNav.vue'
import LoggingMealPicker from '../../components/logging/LoggingMealPicker.vue'
import FoodImage from '../../components/nutrition/FoodImage.vue'
import { listRecipes, logRecipe, RECIPE_PAGE } from '../../lib/api/recipes'
import { formatDate, isIsoDate } from '../../lib/dates'
import { num } from '../../lib/format'
import { diaryRoute, logRoute, useLoggingContext } from '../../lib/logging-route'
import { useLoader, useMutation } from '../../lib/mutation'
import { showNotification } from '../../lib/notifications'
import type { MealType } from '../../lib/nutrition'
import { numericNutrients, recipeAmount, recipePortions } from '../../lib/recipes'
import { useSession } from '../../lib/session'

const router = useRouter()
const { today, userId } = useSession()
const { day, meal: requestedMeal } = useLoggingContext()
const page = ref(0)
const recipes = useLoader(() => listRecipes(page.value * RECIPE_PAGE))
watch(page, recipes.reload, { immediate: true })

type RecipeRow = Awaited<ReturnType<typeof listRecipes>>['rows'][number]
const target = shallowRef<RecipeRow | null>(null)
const dialog = computed({ get: () => target.value !== null, set: (open) => { if (!open) target.value = null } })
const loggedOn = ref('')
const meal = ref<MealType | null>(null)
const servings = ref('1')
const amount = computed(() => recipeAmount(servings.value, 1000))
const save = useMutation(logRecipe, 'Recept se nepodařilo zapsat do deníku.')
const busy = computed(() => save.state.value === 'pending')

function prepare(recipe: RecipeRow) {
  if (busy.value) return
  save.reset()
  target.value = recipe
  meal.value = requestedMeal.value
  loggedOn.value = day.value
  servings.value = '1'
}

async function submit() {
  if (!target.value || !meal.value || !amount.value || !isIsoDate(loggedOn.value)) return
  const date = loggedOn.value
  const owner = userId.value
  const written = await save.run(target.value.id, date, meal.value, amount.value)
  if (!written || owner !== userId.value) return
  dialog.value = false
  showNotification({ tone: 'success', title: 'Recept zapsán do deníku' })
  await router.push(diaryRoute(date, today()))
}
</script>

<template>
  <div class="recipes-page stack">
    <PageHeader title="Moje recepty" :back="diaryRoute(day, today())" back-label="Deník">
      <p class="muted text-body-sm">{{ day === today() ? 'Dnes' : formatDate(day) }}</p>
    </PageHeader>

    <FoodLibraryNav :day="day" :meal="requestedMeal" />
    <div class="stack-sm">
      <AppButton block :to="logRoute('/zapis/recepty/novy', day, requestedMeal)"><AppIcon name="plus-16" /> Nový recept</AppButton>
      <AppButton block variant="secondary" :to="logRoute('/zapis/recepty/novy', day, requestedMeal, { import: '1' })">Importovat z odkazu</AppButton>
    </div>

    <section class="recipes-library stack" aria-label="Moje recepty">
      <PageState :loading="recipes.loading.value" :error="recipes.error.value" :empty="!recipes.data.value?.rows.length"
        empty-title="Zatím nemáš uložený recept" @retry="recipes.reload">
        <ul class="list-reset recipe-list">
          <li v-for="recipe in recipes.data.value?.rows" :key="recipe.id" class="recipe-row">
            <RouterLink class="recipe-link" :to="logRoute(`/zapis/recepty/${recipe.id}`, day, requestedMeal)">
              <FoodImage class="recipe-thumbnail" :src="recipe.photo_data" :size="64" />
              <span class="recipe-copy">
                <span class="recipe-name text-body-sm-semibold">{{ recipe.name }}</span>
                <span class="recipe-energy text-body-xs-semibold">{{ num(numericNutrients(recipe.nutrients_per_serving)['energy-kcal'] ?? 0, 0) }} kcal na porci</span>
                <span class="muted text-body-xs">{{ recipePortions(recipe.servings) }}</span>
              </span>
            </RouterLink>
            <AppButton variant="secondary" class="recipe-log-button" :aria-label="`Zapsat ${recipe.name}`" :disabled="busy" @click="prepare(recipe)">Zapsat</AppButton>
          </li>
        </ul>
        <div v-if="(recipes.data.value?.count ?? 0) > RECIPE_PAGE" class="recipe-actions">
          <AppButton variant="secondary" :disabled="page === 0" @click="page--">Předchozí</AppButton>
          <AppButton variant="secondary" :disabled="(page + 1) * RECIPE_PAGE >= (recipes.data.value?.count ?? 0)" @click="page++">Další</AppButton>
        </div>
      </PageState>
    </section>

    <AppDialog v-model:open="dialog" class="recipe-log-dialog" :title="target?.name ?? 'Zapsat recept'">
      <form class="stack" novalidate @submit.prevent="submit">
        <div v-if="target" class="recipe-log-summary">
          <FoodImage :src="target.photo_data" :size="56" />
          <div class="stack-sm" aria-live="polite">
            <span class="muted text-body-xs">Energie celkem</span>
            <span class="text-body-lg-semibold">{{ amount ? `${num((numericNutrients(target.nutrients_per_serving)['energy-kcal'] ?? 0) * amount, 0)} kcal` : '—' }}</span>
          </div>
        </div>
        <div class="recipe-log-fields">
          <AppField v-model="servings" label="Kolik porcí zapsat?" inputmode="decimal" required :disabled="busy" />
          <AppField v-model="loggedOn" label="Datum" type="date" required :disabled="busy" />
        </div>
        <fieldset class="meal-fieldset" :disabled="busy">
          <LoggingMealPicker v-model="meal" compact label="Část dne" selected-hint="" />
        </fieldset>
        <p v-if="save.error.value" class="notice notice--error text-body-sm" role="alert">{{ save.error.value }}</p>
        <AppButton block type="submit" :disabled="!meal || !amount || !isIsoDate(loggedOn)" :busy="busy">Zapsat do deníku</AppButton>
      </form>
    </AppDialog>
  </div>
</template>

<style scoped>
.recipes-page {
  container-type: inline-size;
}

.recipes-page > :deep(.page-header) {
  margin-bottom: 0;
}

.recipe-list {
  display: grid;
  gap: var(--space-md);
}

.recipe-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
  padding: var(--space-md);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.recipe-actions {
  display: flex;
  gap: var(--space-sm);
  flex-wrap: wrap;
}

.recipe-thumbnail {
  width: clamp(48px, 16cqi, 64px);
  height: auto;
  aspect-ratio: 1;
  border-radius: var(--radius-md);
}

.recipe-copy {
  display: grid;
  gap: var(--space-xs);
  min-width: 0;
  overflow-wrap: anywhere;
}

.recipe-link {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding-block: var(--space-sm);
  flex: 1;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.recipe-link:hover .recipe-name,
.recipe-link:focus-visible .recipe-name {
  text-decoration: underline;
}

.recipe-energy {
  color: var(--color-neutral-strong);
  font-variant-numeric: tabular-nums;
}

.recipe-log-button {
  padding-inline: var(--space-md);
  border-color: transparent;
  background: var(--color-pill);
  color: var(--color-pill-text);
}

.recipe-log-button:hover:not(:disabled) {
  border-color: var(--color-primary-400);
}

.recipe-log-summary {
  display: flex;
  align-items: center;
  gap: var(--space-lg);
  padding: var(--space-md);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
  font-variant-numeric: tabular-nums;
}

.recipe-log-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
  gap: var(--space-md);
}

.meal-fieldset {
  min-width: 0;
  border: 0;
  padding: 0;
}

@container (min-width: 650px) {
  .recipe-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: no-preference) {
  .recipe-log-dialog[open] {
    animation: recipe-log-open 190ms ease-out both;
  }

  .recipe-log-button {
    transition: border-color 150ms ease;
  }

  @keyframes recipe-log-open {
    from { opacity: 0; transform: translateY(8px) scale(.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
}
</style>
