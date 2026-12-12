<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import CoachingFoodForm from '../../components/community/CoachingFoodForm.vue'
import CoachingIdentity from '../../components/community/CoachingIdentity.vue'
import CoachingProgress from '../../components/community/CoachingProgress.vue'
import CoachingWorkoutForm from '../../components/community/CoachingWorkoutForm.vue'
import CommunityTabList from '../../components/community/CommunityTabList.vue'
import { getCoachingDay, updateCoaching } from '../../lib/api/coaching'
import { COACHING_ACCESS_LABELS, refreshCoachingWhileVisible } from '../../lib/coaching'
import { addDays, formatDate, isIsoDate } from '../../lib/dates'
import { duration, grams, kcal, kg, num } from '../../lib/format'
import { useLoader, useTargetDialog } from '../../lib/mutation'
import { MEAL_LABELS, MEALS } from '../../lib/nutrition'
import { useSession } from '../../lib/session'

const { id: relationshipId } = defineProps<{ id: string }>()
const router = useRouter()
const { today, userId } = useSession()
const day = ref(today())
const dateInput = ref(day.value)
const active = ref<'workouts' | 'nutrition' | 'progress'>('workouts')
const tabs = [
  { value: 'workouts', label: 'Tréninky', icon: 'dumbbell' },
  { value: 'nutrition', label: 'Jídelníček', icon: 'burger' },
  { value: 'progress', label: 'Statistiky', icon: 'chart' },
] as const
const panelId = useId()
const clients = { path: '/komunita', query: { tab: 'clients' } }
const diary = useLoader(() => userId.value ? getCoachingDay(relationshipId, day.value) : Promise.resolve(null))
const composer = ref<'workouts' | 'nutrition' | null>(null)
const composerOpen = computed({
  get: () => composer.value !== null,
  set: (open) => { if (!open) composer.value = null },
})
const canLogWorkout = computed(() => diary.data.value?.workouts_access === 'write' && day.value <= diary.data.value.client_today)
const canLogFood = computed(() => diary.data.value?.nutrition_access === 'write')
const dateLabel = computed(() => formatDate(day.value))
const meals = computed(() => MEALS.map((meal) => ({
  label: MEAL_LABELS[meal],
  entries: diary.data.value?.nutrition?.filter((entry) => entry.meal === meal) ?? [],
})).filter(({ entries }) => entries.length))
const totals = computed(() => diary.data.value?.nutrition?.reduce((total, entry) => ({
  energy: total.energy + entry.energy_kcal,
  protein: total.protein + entry.protein_g,
  carbs: total.carbs + entry.carbs_g,
  fat: total.fat + entry.fat_g,
}), { energy: 0, protein: 0, carbs: 0, fat: 0 }))

watch([() => relationshipId, userId, day], () => {
  composer.value = null
  diary.data.value = null
  void diary.reload()
}, { immediate: true, flush: 'sync' })

watch(diary.data, (current, previous) => {
  if (active.value === 'workouts' && !previous && current?.workouts_access === 'none' && current.nutrition_access !== 'none') active.value = 'nutrition'
  if (composer.value === 'workouts' && !canLogWorkout.value) composer.value = null
  if (composer.value === 'nutrition' && !canLogFood.value) composer.value = null
})
watch(diary.error, (error) => { if (error) composer.value = null })
refreshCoachingWhileVisible(diary.reload)

watch(dateInput, (value) => { if (isIsoDate(value)) day.value = value })

function shiftDay(offset: number) {
  const next = addDays(day.value, offset)
  if (isIsoDate(next)) dateInput.value = next
}

function saved() {
  composer.value = null
  void diary.reload()
}

const end = useTargetDialog(async (id: string) => {
  await updateCoaching(id, 'end')
  await router.push(clients)
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Deník klienta" :back="clients" back-label="Klienti">
      <CoachingIdentity v-if="diary.data.value && !diary.error.value" :person="diary.data.value.client" />
    </PageHeader>

    <div v-if="active !== 'progress'" class="coaching-date" aria-label="Datum deníku">
      <AppButton variant="secondary" aria-label="Předchozí den" @click="shiftDay(-1)"><AppIcon name="angle-left" :width="9" /></AppButton>
      <AppField v-model="dateInput" label="Datum deníku" type="date" hide-label @focusout="dateInput = day" />
      <AppButton variant="secondary" aria-label="Další den" @click="shiftDay(1)"><AppIcon name="angle-right" :width="9" /></AppButton>
    </div>

    <PageState :loading="diary.loading.value && !diary.data.value" :error="diary.error.value" @retry="diary.reload">
      <template v-if="diary.data.value">
        <CommunityTabList v-model="active" class="coaching-diary-tabs" :tabs="tabs" label="Deník klienta" :panel-id="panelId" size="sm" />

        <div :id="panelId" class="stack" role="tabpanel" :aria-labelledby="`${panelId}-tab-${active}`" tabindex="0">
          <section v-if="active === 'workouts'" class="stack-sm" aria-labelledby="client-workouts-title">
            <header class="card coaching-section__header">
              <div>
                <h2 id="client-workouts-title" class="text-body-lg-semibold">Tréninky</h2>
                <p class="muted text-body-sm">{{ COACHING_ACCESS_LABELS[diary.data.value.workouts_access] }}</p>
              </div>
              <AppButton v-if="canLogWorkout" @click="composer = 'workouts'">Přidat trénink</AppButton>
            </header>
            <PageState v-if="!diary.data.value.workouts" empty empty-title="Klient tréninky nesdílí" />
            <PageState v-else-if="!diary.data.value.workouts.length" empty empty-title="V tento den nejsou zapsané tréninky" />
            <details v-for="workout in diary.data.value.workouts ?? []" :key="workout.id" class="card coaching-entry">
              <summary class="text-body-md-semibold">
                {{ workout.name }}
                <span class="muted text-body-xs">
                  {{ duration(workout.duration_seconds) }}
                  <template v-if="workout.status === 'aborted'"> · Ukončeno předčasně</template>
                </span>
              </summary>
              <p v-if="!workout.exercises.length" class="muted text-body-sm">Bez zapsaných cviků.</p>
              <ul v-else class="list-reset stack-sm">
                <li v-for="exercise in workout.exercises" :key="exercise.id">
                  <h3 class="text-body-sm-semibold">{{ exercise.name }}</h3>
                  <p v-if="exercise.skipped" class="muted text-body-xs">Přeskočeno</p>
                  <p v-else-if="exercise.cardio" class="muted text-body-sm">
                    {{ duration(exercise.cardio.duration_seconds) }}
                    <template v-if="exercise.cardio.distance_km != null"> · {{ num(exercise.cardio.distance_km, 2) }} km</template>
                  </p>
                  <ol v-else-if="exercise.sets.length" class="coaching-entry__sets list-reset text-body-sm">
                    <li v-for="set in exercise.sets" :key="set.id">
                      {{ set.set_number }}. série · {{ set.reps }} opak. · {{ kg(set.load_kg) }}
                    </li>
                  </ol>
                  <p v-else class="muted text-body-xs">Bez zapsaných sérií.</p>
                </li>
              </ul>
            </details>
          </section>

          <section v-else-if="active === 'nutrition'" class="stack-sm" aria-labelledby="client-nutrition-title">
            <header class="card coaching-section__header">
              <div>
                <h2 id="client-nutrition-title" class="text-body-lg-semibold">Jídelníček</h2>
                <p class="muted text-body-sm">{{ COACHING_ACCESS_LABELS[diary.data.value.nutrition_access] }}</p>
              </div>
              <AppButton v-if="canLogFood" @click="composer = 'nutrition'">Přidat jídlo</AppButton>
            </header>
            <PageState v-if="!diary.data.value.nutrition" empty empty-title="Klient jídelníček nesdílí" />
            <PageState v-else-if="!meals.length" empty empty-title="V tento den není zapsané žádné jídlo" />
            <template v-else-if="totals">
              <dl class="card coaching-totals text-body-sm">
                <div><dt>Energie</dt><dd>{{ kcal(totals.energy) }}</dd></div>
                <div><dt>Bílkoviny</dt><dd>{{ grams(totals.protein) }}</dd></div>
                <div><dt>Sacharidy</dt><dd>{{ grams(totals.carbs) }}</dd></div>
                <div><dt>Tuky</dt><dd>{{ grams(totals.fat) }}</dd></div>
              </dl>
              <article v-for="meal in meals" :key="meal.label" class="card stack-sm">
                <h3 class="text-body-md-semibold">{{ meal.label }}</h3>
                <ul class="list-reset">
                  <li v-for="entry in meal.entries" :key="entry.id" class="coaching-food-entry text-body-sm">
                    <div>
                      <p class="text-body-sm-semibold">{{ entry.name }}</p>
                      <p v-if="entry.group_name || entry.source !== 'quick_add'" class="muted text-body-xs">
                        {{ entry.group_name }}<template v-if="entry.group_name && entry.source !== 'quick_add'"> · </template>
                        <template v-if="entry.source !== 'quick_add'">{{ num(entry.amount, 2) }} {{ entry.base_unit }}</template>
                      </p>
                    </div>
                    <span>{{ kcal(entry.energy_kcal) }}</span>
                  </li>
                </ul>
              </article>
            </template>
          </section>
          <CoachingProgress v-else :key="relationshipId" :relationship-id="relationshipId" />
        </div>

        <AppButton class="coaching-end" variant="text" @click="end.show(relationshipId)">Ukončit spolupráci</AppButton>
      </template>
    </PageState>

    <AppDialog v-model:open="composerOpen" :title="composer === 'nutrition' ? 'Přidat jídlo' : 'Přidat trénink'" :description="`Zápis do deníku klienta · ${dateLabel}`" size="md">
      <CoachingWorkoutForm
        v-if="composer === 'workouts'"
        :relationship-id="relationshipId"
        :day="day"
        @saved="saved"
        @rejected="diary.reload"
      />
      <CoachingFoodForm
        v-if="composer === 'nutrition'"
        :relationship-id="relationshipId"
        :day="day"
        @saved="saved"
        @rejected="diary.reload"
      />
    </AppDialog>

    <AppDialog v-model:open="end.open.value" title="Ukončit spolupráci?" description="Tvůj přístup k deníku klienta skončí. Dosavadní zápisy klientovi zůstanou.">
      <p v-if="end.error.value" class="danger-text text-body-sm" role="alert">{{ end.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" @click="end.open.value = false">Zpět</AppButton>
        <AppButton variant="danger" :busy="end.busy.value" @click="end.confirm()">Ukončit spolupráci</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.coaching-diary-tabs :deep(.community-search-tab) {
  padding-inline: var(--space-xs);
}

@media (width < 380px) {
  .coaching-diary-tabs :deep(.app-icon) {
    display: none;
  }
}

.coaching-date {
  display: grid;
  grid-template-columns: auto minmax(0, 170px) auto;
  align-items: center;
  justify-content: center;
  gap: var(--space-sm);
}

.coaching-section__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  border-inline-start: 4px solid var(--color-nutrient-fats);
  background: color-mix(in srgb, var(--color-nutrient-fats) 5%, var(--color-surface));
}

.coaching-entry summary {
  cursor: pointer;
  overflow-wrap: anywhere;
}

.coaching-entry summary > span {
  margin-inline-start: var(--space-sm);
}

.coaching-entry[open] summary {
  margin-bottom: var(--space-md);
}

.coaching-entry__sets {
  color: var(--color-neutral-strong);
}

.coaching-totals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
  gap: var(--space-md);
  margin: 0;
}

.coaching-totals dt {
  color: var(--color-neutral-strong);
}

.coaching-totals dd {
  margin: 0;
  font-weight: var(--font-weight-semibold);
}

.coaching-food-entry {
  display: flex;
  justify-content: space-between;
  gap: var(--space-sm);
  padding-block: var(--space-sm);
  border-top: 1px solid var(--color-divider);
}

.coaching-food-entry > span {
  flex-shrink: 0;
}

.coaching-end {
  align-self: flex-start;
}
</style>
