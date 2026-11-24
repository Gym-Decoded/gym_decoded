<script setup lang="ts">
import { computed, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import BrandHorizontal from '../components/brand/BrandHorizontal.vue'
import PageState from '../components/app/PageState.vue'
import AppButton from '../components/app/AppButton.vue'
import { useLoader } from '../lib/mutation'
import { formatDate } from '../lib/dates'
import { useSession } from '../lib/session'
import { STATUS_URL, SUPPORT_EMAIL } from '../lib/config'
import { getLegalDocuments } from '../lib/api/settings'

const route = useRoute()
const { session } = useSession()

const SECTIONS = [
  { kind: 'terms_of_use', anchor: 'podminky', title: 'Podmínky používání' },
  { kind: 'privacy_policy', anchor: 'soukromi', title: 'Ochrana osobních údajů' },
  { kind: 'cookies_policy', anchor: 'cookies', title: 'Cookies' },
  { kind: 'shop_terms', anchor: 'obchodni-podminky', title: 'Obchodní podmínky' },
  { kind: 'returns_policy', anchor: 'vraceni', title: 'Vrácení zboží a odstoupení od smlouvy' },
  { kind: 'complaints_policy', anchor: 'reklamace', title: 'Reklamační řád' },
]

const docs = useLoader(getLegalDocuments)
void docs.reload()
const byKind = computed(() => new Map((docs.data.value ?? []).map((d) => [d.kind, d])))

// Anchors only exist after the documents load, so scroll once they are rendered.
watch(
  () => [docs.data.value, route.hash] as const,
  async ([data, hash]) => {
    if (!data || !hash) return
    await nextTick()
    document.getElementById(hash.slice(1))?.scrollIntoView()
  },
  { immediate: true },
)
</script>

<template>
  <main id="main" class="about">
    <header class="row-between">
      <RouterLink :to="session ? '/denik' : '/prihlaseni'" aria-label="Gym Decoded – domů"><BrandHorizontal /></RouterLink>
      <AppButton variant="secondary" :to="session ? '/nastaveni' : '/prihlaseni'">{{ session ? 'Zpět do aplikace' : 'Přihlásit se' }}</AppButton>
    </header>
    <h1 class="text-heading-sm-m">O aplikaci a zdroje dat</h1>

    <section id="zdroje" class="card stack-sm" aria-labelledby="sources-heading">
      <h2 id="sources-heading" class="text-body-lg-semibold">Databáze potravin</h2>
      <p class="text-body-sm">
        Katalog potravin vychází z databáze <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>,
        kterou tvoří komunita přispěvatelů. Databáze je dostupná pod licencí
        <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">Open Database License (ODbL)</a>,
        jednotlivé záznamy pod licencí
        <a href="https://opendatacommons.org/licenses/dbcl/1-0/" target="_blank" rel="noopener noreferrer">Database Contents License</a>.
        Fotografie produktů jsou pod licencí
        <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>.
      </p>
      <p class="text-body-sm">
        Gym Decoded používá výběr produktů prodávaných v Česku a na Slovensku s upravenými nutričními hodnotami a porcemi. Tato odvozená
        databáze je dostupná pod stejnou licencí ODbL. U produktů z Open Food Facts najdeš odkaz na původní záznam.
      </p>
      <p class="text-body-sm">
        Obecné potraviny čerpají také z referenční tabulky
        <a href="https://doi.org/10.5281/zenodo.17550133" target="_blank" rel="noopener noreferrer">Anses. 2025. Ciqual French food composition table.</a>
        Hodnoty jsou vztažené ke 100 g jedlé části. Data jsou dostupná pod licencí
        <a href="https://ciqual.anses.fr/cms/en/node/22" target="_blank" rel="noopener noreferrer">Licence Ouverte 2.0</a>.
      </p>
      <p class="text-body-sm">
        Údaje v katalogu nemusí být úplné ani přesné. Vlastní potraviny a záznamy v deníku jsou soukromé, nejsou součástí katalogu a nikam se
        nepublikují.
      </p>
    </section>

    <PageState :loading="docs.loading.value && !docs.data.value" :error="docs.error.value" @retry="docs.reload">
      <section v-for="s in SECTIONS" :id="s.anchor" :key="s.kind" class="card stack-sm" :aria-labelledby="`${s.anchor}-heading`">
        <h2 :id="`${s.anchor}-heading`" class="text-body-lg-semibold">{{ byKind.get(s.kind)?.title ?? s.title }}</h2>
        <template v-if="byKind.get(s.kind)">
          <p class="text-body-xs muted">Verze {{ byKind.get(s.kind)!.version }}<template v-if="byKind.get(s.kind)!.published_at">, platné od {{ formatDate(byKind.get(s.kind)!.published_at!.slice(0, 10)) }}</template></p>
          <div class="legal-text text-body-sm">{{ byKind.get(s.kind)!.body_md }}</div>
        </template>
        <p v-else class="text-body-sm muted">Dokument připravujeme. Bude zveřejněn před spuštěním.</p>
      </section>
    </PageState>

    <section class="card stack-sm text-body-sm" aria-label="Kontakt">
      <p v-if="SUPPORT_EMAIL">Kontakt: <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a></p>
      <p v-if="STATUS_URL"><a :href="STATUS_URL" target="_blank" rel="noopener noreferrer">Stav služby</a></p>
    </section>
  </main>
</template>

<style scoped>
.about {
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);
  max-width: 860px;
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg) 64px;
}

.legal-text {
  white-space: pre-wrap;
}
</style>
