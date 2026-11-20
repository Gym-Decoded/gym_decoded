<script setup lang="ts">
import { computed, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/dates'
import { loadProfile } from '../../lib/session'
import { getConsents, recordConsent, type ConsentKind } from '../../lib/api/settings'

const ITEMS: { kind: ConsentKind; title: string; description: string }[] = [
  {
    kind: 'personalization',
    title: 'Personalizovaná doporučení',
    description:
      'Použití údajů o těle a aktivitě (věk, výška, hmotnost, pohlaví, aktivita) k návrhu denního cíle kalorií a maker. Bez souhlasu aplikace funguje dál, cíle zadáváš ručně. Souhlas nemá vliv na sdílení s přáteli ani na AI zpracování.',
  },
  { kind: 'analytics_cookies', title: 'Analytické cookies', description: 'Anonymní měření návštěvnosti webu, které nám pomáhá aplikaci zlepšovat.' },
  { kind: 'marketing_cookies', title: 'Marketingové cookies', description: 'Měření kampaní a zobrazování relevantní reklamy.' },
  { kind: 'marketing_emails', title: 'Novinky e-mailem', description: 'Občasné e-maily o novinkách a obchodě.' },
]

const consents = useLoader(getConsents)
void consents.reload()
const state = computed(() => new Map((consents.data.value ?? []).map((c) => [c.kind, c])))

const busy = ref<ConsentKind | null>(null)
const error = ref<string | null>(null)

async function set(kind: ConsentKind, granted: boolean) {
  error.value = null
  busy.value = kind
  try {
    await recordConsent(kind, granted, 'settings')
    await consents.reload()
    if (kind === 'personalization') await loadProfile(true)
  } catch (e) {
    error.value = errorMessage(e, 'Volbu se nepodařilo uložit.')
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Soukromí a souhlasy" back="/nastaveni" back-label="Nastavení" />
    <PageState :loading="consents.loading.value && !consents.data.value" :error="consents.error.value" @retry="consents.reload">
      <ul class="list-reset stack-sm">
        <li v-for="item in ITEMS" :key="item.kind" class="card stack-sm">
          <label class="row-between">
            <span class="text-body-md-semibold">{{ item.title }}</span>
            <input
              type="checkbox"
              role="switch"
              :checked="state.get(item.kind)?.granted ?? false"
              :disabled="busy === item.kind"
              :aria-describedby="`consent-${item.kind}`"
              @change="set(item.kind, ($event.target as HTMLInputElement).checked)"
            />
          </label>
          <p :id="`consent-${item.kind}`" class="text-body-sm muted">{{ item.description }}</p>
          <p class="text-body-xs muted" role="status">
            <template v-if="busy === item.kind">Ukládám…</template>
            <template v-else-if="state.get(item.kind)?.created_at">
              {{ state.get(item.kind)?.granted ? 'Uděleno' : 'Odvoláno' }} {{ formatDateTime(state.get(item.kind)!.created_at!) }}
            </template>
            <template v-else>Neuděleno</template>
          </p>
        </li>
      </ul>
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
    </PageState>
    <p class="text-body-sm">
      <RouterLink to="/o-aplikaci#podminky">Podmínky používání</RouterLink> ·
      <RouterLink to="/o-aplikaci#soukromi">Ochrana soukromí</RouterLink> ·
      <RouterLink to="/o-aplikaci#cookies">Cookies</RouterLink>
    </p>
  </div>
</template>
