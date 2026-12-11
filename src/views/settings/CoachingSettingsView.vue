<script setup lang="ts">
import { ref, watch } from 'vue'
import AppButton from '../../components/app/AppButton.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import AppField from '../../components/app/AppField.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppIcon from '../../components/base/AppIcon.vue'
import CoachingIdentity from '../../components/community/CoachingIdentity.vue'
import CommunitySharingSwitch from '../../components/community/CommunitySharingSwitch.vue'
import { findCoach, requestCoaching, setCoachingPermissions, setCoachMode, updateCoaching, type CoachingAccess, type CoachingPermissions, type CoachingRelationship, type CoachSearchResult } from '../../lib/api/coaching'
import { COACHING_ACCESS_LABELS, useCoachingOverview } from '../../lib/coaching'
import { useAction, useTargetDialog } from '../../lib/mutation'
import { useSession } from '../../lib/session'

const { profile, userId } = useSession()
const overview = useCoachingOverview()
const username = ref('')
const searched = ref(false)
const result = ref<CoachSearchResult | null>(null)
const notice = ref('')
const accessOptions = Object.entries(COACHING_ACCESS_LABELS).map(([value, label]) => ({ value, label }))
const draft = ref<CoachingPermissions>({ workouts: 'none', nutrition: 'none', share_weight: false })

watch([username, userId], () => {
  result.value = null
  searched.value = false
  notice.value = ''
})

const lookup = useAction(async () => {
  const query = username.value
  const owner = userId.value
  const person = await findCoach(query)
  if (query === username.value && owner === userId.value) {
    result.value = person
    searched.value = true
  }
}, 'Trenéra se nepodařilo vyhledat.')

const changeMode = useAction(async (enabled: boolean) => {
  await setCoachMode(enabled)
  if (overview.data.value) overview.data.value = { ...overview.data.value, enabled }
  await overview.reload()
})

const send = useAction(async (coach: CoachSearchResult) => {
  await requestCoaching(coach.id)
  result.value = null
  searched.value = false
  notice.value = `Žádost pro @${coach.username} byla odeslána.`
  await overview.reload()
})

const cancel = useAction(async (id: string) => {
  await updateCoaching(id, 'cancel')
  await overview.reload()
})

const editAccess = useTargetDialog(async (coach: CoachingRelationship) => {
  await setCoachingPermissions(coach.id, draft.value)
  await overview.reload()
})

function openAccess(coach: CoachingRelationship) {
  draft.value = { workouts: coach.workouts, nutrition: coach.nutrition, share_weight: coach.share_weight }
  editAccess.show(coach)
}

const end = useTargetDialog(async (coach: CoachingRelationship) => {
  await updateCoaching(coach.id, 'end')
  await overview.reload()
})

watch(userId, () => {
  editAccess.open.value = false
  end.open.value = false
})
</script>

<template>
  <div class="stack">
    <PageHeader title="Trenérská spolupráce" back="/nastaveni" back-label="Nastavení" />
    <PageState :loading="overview.loading.value && !overview.data.value" :error="overview.error.value" @retry="overview.reload">
      <template v-if="overview.data.value">
        <section class="card stack-sm coaching-mode" aria-labelledby="coach-mode-heading">
          <div class="coaching-mode__control">
            <span class="coaching-mark"><AppIcon name="dumbbell" :width="24" /></span>
            <div class="coaching-mode__copy">
              <h2 id="coach-mode-heading" class="text-body-lg-semibold">Trenérský režim</h2>
              <p class="text-body-sm muted">Umožní ostatním najít tě podle @tagu a požádat o spolupráci.</p>
            </div>
            <CommunitySharingSwitch
              label="Trenérský režim"
              :model-value="overview.data.value.enabled"
              :disabled="changeMode.busy.value"
              @update:model-value="changeMode.run"
            />
          </div>
          <p v-if="changeMode.error.value" class="danger-text text-body-sm" role="alert">{{ changeMode.error.value }}</p>
          <div v-if="overview.data.value.enabled || overview.data.value.clients.length || overview.data.value.incoming.length" class="coaching-mode__footer">
            <p v-if="overview.data.value.enabled && profile?.username" class="text-body-sm">Tvůj tag <strong>@{{ profile.username }}</strong></p>
            <p v-if="overview.data.value.clients.length" class="text-body-xs muted">Vypnutí režimu zastaví nové žádosti. Přístup ke stávajícím klientům dál řídí klienti.</p>
            <AppButton variant="secondary" :to="{ path: '/komunita', query: { tab: 'clients' } }">
              {{ overview.data.value.incoming.length ? `Klienti a žádosti (${overview.data.value.incoming.length})` : 'Přejít na klienty' }}
            </AppButton>
          </div>
        </section>

        <section class="card stack-sm" aria-labelledby="add-coach-heading">
          <h2 id="add-coach-heading" class="text-body-lg-semibold">Přidat trenéra</h2>
          <p class="text-body-sm muted">Zadej přesný @tag trenéra a pošli mu žádost o spolupráci.</p>
          <form class="coach-search" @submit.prevent="lookup.run()">
            <AppField v-model="username" label="Tag trenéra" placeholder="@jmeno" autocomplete="off" required :maxlength="32" />
            <AppButton type="submit" variant="secondary" :disabled="!username.trim()" :busy="lookup.busy.value">Vyhledat</AppButton>
          </form>
          <p v-if="lookup.error.value || send.error.value" class="danger-text text-body-sm" role="alert">{{ lookup.error.value || send.error.value }}</p>
          <p v-if="notice" class="text-body-sm" role="status">{{ notice }}</p>
          <div v-if="result" class="coach-row">
            <CoachingIdentity :person="result" />
            <AppButton v-if="result.status === 'available'" :busy="send.busy.value" @click="send.run(result)">Požádat o spolupráci</AppButton>
            <p v-else class="text-body-sm muted">{{ result.status === 'pending' ? 'Žádost čeká na přijetí' : 'Už spolupracujete' }}</p>
          </div>
          <p v-else-if="searched" class="text-body-sm muted" role="status">Pod tímto tagem jsme nenašli trenéra, který přijímá žádosti.</p>
        </section>

        <section class="card stack-sm" aria-labelledby="my-coaches-heading">
          <div>
            <h2 id="my-coaches-heading" class="text-body-lg-semibold">Moji trenéři</h2>
            <p class="text-body-sm muted">Po přijetí žádosti nastavíš každému trenérovi přístup zvlášť. Výchozí nastavení je Bez přístupu.</p>
          </div>
          <p v-if="cancel.error.value" class="danger-text text-body-sm" role="alert">{{ cancel.error.value }}</p>
          <p v-if="!overview.data.value.coaches.length && !overview.data.value.outgoing.length" class="text-body-sm muted">Zatím tu nemáš trenéra ani otevřenou žádost.</p>
          <ul v-else class="list-reset">
            <li v-for="coach in overview.data.value.coaches" :key="coach.id" class="coach-row">
              <div class="stack-sm">
                <CoachingIdentity :person="coach" />
                <p class="text-body-xs muted">
                  Tréninky · {{ COACHING_ACCESS_LABELS[coach.workouts] }}<br>
                  Jídelníček · {{ COACHING_ACCESS_LABELS[coach.nutrition] }}<br>
                  Váha · {{ coach.share_weight ? 'Jen prohlížet' : 'Bez přístupu' }}
                </p>
              </div>
              <div class="coach-actions">
                <AppButton variant="secondary" @click="openAccess(coach)">Nastavit přístup</AppButton>
                <AppButton variant="text" @click="end.show(coach)">Ukončit spolupráci</AppButton>
              </div>
            </li>
            <li v-for="request in overview.data.value.outgoing" :key="request.id" class="coach-row">
              <div class="stack-sm">
                <CoachingIdentity :person="request" />
                <p class="text-body-xs muted">Čeká na přijetí</p>
              </div>
              <AppButton variant="secondary" :disabled="cancel.busy.value" @click="cancel.run(request.id)">Zrušit žádost</AppButton>
            </li>
          </ul>
        </section>
      </template>
    </PageState>

    <AppDialog
      v-model:open="editAccess.open.value"
      title="Přístup trenéra"
      :description="editAccess.target.value ? `Vyber, co může @${editAccess.target.value.username} dělat ve tvém deníku.` : undefined"
    >
      <form class="stack" @submit.prevent="editAccess.confirm()">
        <AppField
          :model-value="draft.workouts"
          label="Tréninky"
          :select-options="accessOptions"
          :disabled="editAccess.busy.value"
          @update:model-value="draft.workouts = $event as CoachingAccess"
        />
        <AppField
          :model-value="draft.nutrition"
          label="Jídelníček"
          :select-options="accessOptions"
          :disabled="editAccess.busy.value"
          @update:model-value="draft.nutrition = $event as CoachingAccess"
        />
        <div class="coach-weight-access">
          <div>
            <p class="text-body-sm-semibold">Sdílet váhu</p>
            <p class="text-body-xs muted">Trenér uvidí i dosavadní záznamy váhy. Přístup můžeš kdykoli vypnout.</p>
          </div>
          <CommunitySharingSwitch v-model="draft.share_weight" label="Sdílet váhu" :disabled="editAccess.busy.value" />
        </div>
        <p v-if="editAccess.error.value" class="danger-text text-body-sm" role="alert">{{ editAccess.error.value }}</p>
        <AppButton type="submit" :busy="editAccess.busy.value">Uložit přístup</AppButton>
      </form>
    </AppDialog>

    <AppDialog v-model:open="end.open.value" title="Ukončit spolupráci?" description="Trenér tím ztratí přístup k tvému deníku. Dosavadní zápisy v deníku zůstanou.">
      <p v-if="end.error.value" class="danger-text text-body-sm" role="alert">{{ end.error.value }}</p>
      <template #actions>
        <AppButton variant="secondary" @click="end.open.value = false">Zpět</AppButton>
        <AppButton variant="danger" :busy="end.busy.value" @click="end.confirm()">Ukončit spolupráci</AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
.coach-weight-access {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}

.coaching-mode {
  border-color: color-mix(in srgb, var(--color-nutrient-fats) 28%, var(--color-divider));
  background: color-mix(in srgb, var(--color-nutrient-fats) 5%, var(--color-surface));
}

.coaching-mode__control {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.coaching-mode__copy {
  flex: 1;
}

.coaching-mark {
  display: grid;
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: var(--radius-md);
  color: var(--color-nutrient-fats);
  background: color-mix(in srgb, var(--color-nutrient-fats) 13%, var(--color-surface));
}

.coaching-mode__footer,
.coach-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm);
}

.coaching-mode__footer {
  padding-top: var(--space-md);
}

.coach-search,
.coach-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-md);
}

.coach-search > :first-child {
  flex: 1 1 220px;
}

.coach-row {
  align-items: center;
  padding-block: var(--space-md);
  border-top: 1px solid var(--color-divider);
}

@media (max-width: 380px) {
  .coaching-mark {
    display: none;
  }
}
</style>
