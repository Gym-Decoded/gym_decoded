<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import WorkoutSetEditDialog from '../../components/workout/WorkoutSetEditDialog.vue'
import WorkoutShare from '../../components/workout/WorkoutShare.vue'
import { useSession } from '../../lib/session'
import { useAction, useLoader } from '../../lib/mutation'
import { formatDate, formatDateTime } from '../../lib/dates'
import { clock, duration, num } from '../../lib/format'
import { ENERGY_METHOD_LABELS } from '../../components/workout/cardio'
import { deleteSession, getSession, type SessionSet } from '../../lib/api/workouts'

const route = useRoute()
const router = useRouter()
const { timeZone } = useSession()

const detail = useLoader(() => getSession(Number(route.params.id)))
void detail.reload()

const editing = ref<SessionSet | null>(null)
const setBusy = ref(false)
const confirmDelete = ref(false)

const removeSession = useAction(async () => {
  const id = detail.data.value?.id
  if (!id) return
  await deleteSession(id)
  await router.push('/trenink/historie')
})
</script>

<template>
  <div class="stack">
    <PageState :loading="detail.loading.value" :error="detail.error.value" :empty="!detail.loading.value && !detail.error.value && !detail.data.value" empty-title="Trénink nebyl nalezen" @retry="detail.reload">
      <template v-if="detail.data.value">
        <PageHeader :title="detail.data.value.name" back="/trenink/historie" back-label="Historie">
          <div class="row">
            <p class="muted text-body-sm">{{ formatDate(detail.data.value.performed_on) }}</p>
            <span v-if="detail.data.value.status === 'aborted'" class="badge badge--almost">Ukončeno předčasně</span>
          </div>
        </PageHeader>
        <dl class="card detail-metrics">
          <div>
            <dt class="muted text-body-xs">Délka tréninku</dt>
            <dd class="text-heading-xs-m">{{ duration(detail.data.value.duration_seconds ?? detail.data.value.elapsed_seconds) }}</dd>
          </div>
          <div v-if="detail.data.value.energy_kcal">
            <dt class="muted text-body-xs">Energie</dt>
            <dd class="text-heading-xs-m">~{{ num(detail.data.value.energy_kcal, 0) }} kcal</dd>
          </div>
        </dl>
        <WorkoutShare v-if="detail.data.value.status === 'completed'" :session="detail.data.value" variant="secondary" block />
        <section v-for="e in detail.data.value.exercises" :key="e.id" class="card">
          <div class="row-between">
            <h2 class="detail-exercise-name text-body-md-semibold">{{ e.name }}</h2>
            <span v-if="e.kind === 'cardio'" class="muted text-body-xs">kardio<template v-if="e.skipped"> · přeskočeno</template></span>
            <span v-else class="muted text-body-xs">plán {{ e.planned_sets }} sérií<template v-if="e.skipped"> · přeskočeno</template></span>
          </div>
          <template v-if="e.kind === 'cardio'">
            <p v-if="!e.cardio" class="muted text-body-sm">Bez naměřeného času.</p>
            <dl v-else class="cardio-result text-body-sm">
              <div><dt>Čas</dt><dd>{{ clock(e.cardio.duration_seconds) }}</dd></div>
              <div v-if="e.cardio.distance_km != null"><dt>Vzdálenost</dt><dd>{{ num(e.cardio.distance_km, 2) }} km</dd></div>
              <div v-if="e.cardio.speed_kmh != null"><dt>Rychlost</dt><dd>{{ num(e.cardio.speed_kmh) }} km/h</dd></div>
              <div v-if="e.cardio.incline_pct != null"><dt>Sklon</dt><dd>{{ num(e.cardio.incline_pct) }} %</dd></div>
              <div v-if="e.cardio.level != null"><dt>Úroveň</dt><dd>{{ e.cardio.level }}</dd></div>
              <div v-if="e.cardio.avg_heart_rate != null"><dt>Průměrný tep</dt><dd>{{ e.cardio.avg_heart_rate }} tepů/min</dd></div>
              <div><dt>Energie</dt><dd>~{{ num(e.cardio.energy_kcal, 0) }} kcal <span class="muted text-body-xs">({{ ENERGY_METHOD_LABELS[e.cardio.energy_method] ?? '' }})</span></dd></div>
            </dl>
          </template>
          <p v-else-if="!e.sets.length" class="muted text-body-sm">Bez zapsaných sérií.</p>
          <table v-else class="data-table detail-sets text-body-sm">
            <thead>
              <tr><th scope="col">Série</th><th scope="col">Zátěž</th><th scope="col">Opakování</th><th scope="col">e1RM</th><th scope="col"><span class="visually-hidden">Akce</span></th></tr>
            </thead>
            <tbody>
              <tr v-for="set in e.sets" :key="set.id">
                <td>{{ set.set_number }}</td>
                <td>{{ num(set.load_kg) }} kg</td>
                <td>{{ set.reps }}</td>
                <td>{{ set.e1rm_kg != null ? `${num(set.e1rm_kg)} kg` : '—' }}</td>
                <td><AppButton variant="text" :aria-label="`Opravit sérii ${set.set_number} cviku ${e.name}`" :disabled="setBusy || removeSession.busy.value" @click="editing = set">Opravit</AppButton></td>
              </tr>
            </tbody>
          </table>
        </section>
        <p class="muted text-body-xs">Začátek {{ formatDateTime(detail.data.value.started_at, timeZone) }}. Opravy sérií se promítnou do statistik cviků.</p>
        <AppButton variant="secondary" :disabled="setBusy || removeSession.busy.value" @click="confirmDelete = true">Smazat trénink</AppButton>
      </template>
    </PageState>

    <WorkoutSetEditDialog v-model="editing" v-model:busy="setBusy" allow-delete @changed="detail.reload" />

    <AppDialog v-model:open="confirmDelete" title="Smazat trénink?" description="Trénink zmizí z historie, statistik i sdílených příspěvků. Sestava zůstane.">
      <p v-if="removeSession.error.value" class="danger-text text-body-sm" role="alert">{{ removeSession.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="removeSession.busy.value" @click="removeSession.run()">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.detail-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
  gap: var(--space-lg);
}

.detail-metrics dd {
  margin: var(--space-sm) 0 0;
  font-variant-numeric: tabular-nums;
}

.detail-exercise-name {
  overflow-wrap: anywhere;
}

.detail-sets {
  font-variant-numeric: tabular-nums;
}

.detail-sets :is(th, td) {
  padding-inline: var(--space-sm);
}

.detail-sets tbody tr:nth-child(odd) {
  background: var(--color-neutral-100);
}

.detail-sets :is(th, td):last-child {
  text-align: end;
}

.detail-sets :deep(.app-button) {
  color: var(--color-pill-text);
}

@media (width < 400px) {
  .detail-sets {
    font-size: var(--font-size-body-xs);
  }

  .detail-sets :deep(.app-button) {
    padding-inline: var(--space-sm);
    font-size: var(--font-size-body-xs);
  }
}

.cardio-result {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: var(--space-md) var(--space-lg);
  margin: 0;
}

.cardio-result dt {
  color: var(--color-neutral-strong);
  font-size: 12px;
}

.cardio-result dd {
  margin: 0;
  font-weight: var(--font-weight-medium);
}
</style>
