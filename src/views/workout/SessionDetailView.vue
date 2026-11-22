<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useSession } from '../../lib/session'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { formatDate, formatDateTime } from '../../lib/dates'
import { clock, duration, num, parseDecimal } from '../../lib/format'
import { ENERGY_METHOD_LABELS } from '../../components/workout/cardio'
import { deleteSession, deleteSet, getSession, updateSet, type SessionSet } from '../../lib/api/workouts'

const route = useRoute()
const router = useRouter()
const { timeZone } = useSession()

const detail = useLoader(() => getSession(Number(route.params.id)))
void detail.reload()

const editing = ref<SessionSet | null>(null)
const editLoad = ref('')
const editReps = ref('')
const editError = ref<string | null>(null)
const busy = ref(false)
const editOpen = computed({ get: () => editing.value !== null, set: (v) => { if (!v) editing.value = null } })
const confirmDelete = ref(false)
const deleteError = ref<string | null>(null)

function openEdit(set: SessionSet) {
  editing.value = set
  editLoad.value = String(set.load_kg).replace('.', ',')
  editReps.value = String(set.reps)
  editError.value = null
}

async function saveSet() {
  if (!editing.value) return
  const l = parseDecimal(editLoad.value)
  const r = parseDecimal(editReps.value)
  if (l == null || l < 0 || l > 1000 || r == null || !Number.isInteger(r) || r < 0 || r > 200) {
    editError.value = 'Zátěž 0–1000 kg a opakování 0–200.'
    return
  }
  busy.value = true
  try {
    await updateSet(editing.value.id, l, r)
    editing.value = null
    await detail.reload()
  } catch (e) {
    editError.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function removeSet() {
  if (!editing.value) return
  busy.value = true
  try {
    await deleteSet(editing.value.id)
    editing.value = null
    await detail.reload()
  } catch (e) {
    editError.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function removeSession() {
  const id = detail.data.value?.id
  if (!id) return
  busy.value = true
  try {
    await deleteSession(id)
    await router.push('/trenink/historie')
  } catch (e) {
    deleteError.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageState :loading="detail.loading.value" :error="detail.error.value" :empty="!detail.loading.value && !detail.error.value && !detail.data.value" empty-title="Trénink nebyl nalezen" @retry="detail.reload">
      <template v-if="detail.data.value">
        <PageHeader :title="detail.data.value.name" back="/trenink/historie" back-label="Historie">
          <p class="muted text-body-sm">
            {{ formatDate(detail.data.value.performed_on) }} · {{ duration(detail.data.value.duration_seconds ?? detail.data.value.elapsed_seconds) }}
            <template v-if="detail.data.value.energy_kcal"> · ~{{ num(detail.data.value.energy_kcal, 0) }} kcal</template>
            <template v-if="detail.data.value.status === 'aborted'"> · ukončeno předčasně</template>
          </p>
        </PageHeader>
        <section v-for="e in detail.data.value.exercises" :key="e.id" class="card">
          <div class="row-between">
            <h2 class="text-body-md-semibold">{{ e.name }}</h2>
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
          <table v-else class="data-table text-body-sm">
            <thead>
              <tr><th scope="col">Série</th><th scope="col">Zátěž</th><th scope="col">Opakování</th><th scope="col">e1RM</th><th scope="col"><span class="visually-hidden">Akce</span></th></tr>
            </thead>
            <tbody>
              <tr v-for="set in e.sets" :key="set.id">
                <td>{{ set.set_number }}</td>
                <td>{{ num(set.load_kg) }} kg</td>
                <td>{{ set.reps }}</td>
                <td>{{ set.e1rm_kg != null ? `${num(set.e1rm_kg)} kg` : '—' }}</td>
                <td><button type="button" class="chip text-body-xs-semibold" :aria-label="`Opravit sérii ${set.set_number} cviku ${e.name}`" @click="openEdit(set)">Opravit</button></td>
              </tr>
            </tbody>
          </table>
        </section>
        <p class="muted text-body-xs">Začátek {{ formatDateTime(detail.data.value.started_at, timeZone) }}. Opravy sérií se promítnou do statistik cviků.</p>
        <AppButton variant="secondary" @click="confirmDelete = true">Smazat trénink</AppButton>
      </template>
    </PageState>

    <AppDialog v-model:open="editOpen" title="Opravit sérii">
      <div class="stack-sm">
        <AppField v-model="editLoad" label="Zátěž" inputmode="decimal" suffix="kg" />
        <AppField v-model="editReps" label="Opakování" inputmode="numeric" />
        <p v-if="editError" class="danger-text text-body-sm" role="alert">{{ editError }}</p>
      </div>
      <template #actions>
        <AppButton variant="secondary" :disabled="busy" @click="removeSet">Smazat sérii</AppButton>
        <AppButton :busy="busy" @click="saveSet">Uložit</AppButton>
      </template>
    </AppDialog>

    <AppDialog v-model:open="confirmDelete" title="Smazat trénink?" description="Trénink a jeho série se odstraní z historie a statistik. Sestava zůstane.">
      <p v-if="deleteError" class="danger-text text-body-sm" role="alert">{{ deleteError }}</p>
      <template #actions>
        <AppButton variant="secondary" @click="confirmDelete = false">Zrušit</AppButton>
        <AppButton variant="danger" :busy="busy" @click="removeSession">Smazat</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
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
