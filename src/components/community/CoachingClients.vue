<script setup lang="ts">
import AppButton from '../app/AppButton.vue'
import AppIcon from '../base/AppIcon.vue'
import PageState from '../app/PageState.vue'
import CoachingIdentity from './CoachingIdentity.vue'
import { updateCoaching, type CoachingOverview } from '../../lib/api/coaching'
import { COACHING_ACCESS_LABELS } from '../../lib/coaching'
import { useAction } from '../../lib/mutation'

defineProps<{ overview: CoachingOverview }>()
const emit = defineEmits<{ refresh: [] }>()
const response = useAction(async (id: string, action: 'accept' | 'decline') => {
  await updateCoaching(id, action)
  emit('refresh')
})
</script>

<template>
  <div class="stack">
    <section v-if="overview.incoming.length" class="card stack-sm coaching-requests" aria-labelledby="coaching-requests-heading">
      <div>
        <h2 id="coaching-requests-heading" class="text-body-lg-semibold">Žádosti o spolupráci</h2>
        <p v-if="!overview.enabled" class="text-body-sm muted">Pro přijetí žádosti zapni trenérský režim.</p>
      </div>
      <p v-if="response.error.value" class="danger-text text-body-sm" role="alert">{{ response.error.value }}</p>
      <ul class="list-reset">
        <li v-for="request in overview.incoming" :key="request.id" class="coaching-request">
          <CoachingIdentity :person="request" />
          <div class="coaching-request__actions">
            <AppButton
              variant="secondary"
              :aria-label="`Odmítnout žádost od @${request.username}`"
              :disabled="response.busy.value"
              @click="response.run(request.id, 'decline')"
            >Odmítnout</AppButton>
            <AppButton
              :aria-label="`Přijmout žádost od @${request.username}`"
              :disabled="!overview.enabled || response.busy.value"
              @click="response.run(request.id, 'accept')"
            >Přijmout</AppButton>
          </div>
        </li>
      </ul>
    </section>

    <section class="stack-sm" aria-labelledby="coaching-clients-heading">
      <h2 id="coaching-clients-heading" class="text-body-lg-semibold">Moji klienti</h2>
      <PageState
        :empty="!overview.clients.length"
        empty-title="Zatím nemáš žádné klienty"
        empty-text="Pošli zájemci svůj @tag. Najde tě v nastavení pod Přidat trenéra a pošle ti žádost."
      >
        <ul class="list-reset stack-sm">
          <li v-for="client in overview.clients" :key="client.id">
            <RouterLink class="coaching-client card" :to="{ name: 'coaching-client', params: { id: client.id } }">
              <div class="coaching-client__main">
                <CoachingIdentity :person="client" />
                <AppIcon name="angle-right" :width="9" />
              </div>
              <dl class="coaching-client__access text-body-xs">
                <div><dt>Tréninky</dt><dd>{{ COACHING_ACCESS_LABELS[client.workouts] }}</dd></div>
                <div><dt>Jídelníček</dt><dd>{{ COACHING_ACCESS_LABELS[client.nutrition] }}</dd></div>
              </dl>
            </RouterLink>
          </li>
        </ul>
      </PageState>
    </section>
  </div>
</template>

<style scoped>
.coaching-requests {
  border-color: color-mix(in srgb, var(--color-nutrient-fats) 30%, var(--color-divider));
  background: color-mix(in srgb, var(--color-nutrient-fats) 5%, var(--color-surface));
}

.coaching-request,
.coaching-client__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}

.coaching-request {
  flex-wrap: wrap;
  padding-block: var(--space-md);
  border-top: 1px solid var(--color-divider);
}

.coaching-request__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm);
}

.coaching-client {
  display: grid;
  gap: var(--space-md);
  border-inline-start: 4px solid var(--color-nutrient-fats);
  color: var(--color-black-800);
  text-decoration: none;
}

.coaching-client:hover {
  background: color-mix(in srgb, var(--color-nutrient-fats) 5%, var(--color-surface));
}

.coaching-client__main > :last-child {
  flex-shrink: 0;
  color: var(--color-nutrient-fats);
}

.coaching-client__access {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-md);
  margin: 0;
  padding-top: var(--space-sm);
  border-top: 1px solid var(--color-divider);
}

.coaching-client__access dt {
  color: var(--color-neutral-strong);
}

.coaching-client__access dd {
  margin: 0;
  font-weight: var(--font-weight-semibold);
}
</style>
