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
import sources from '../seo/about-sources.html?raw'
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
  <a class="about__skip" href="#main">Přejít na obsah</a>
  <main id="main" class="about" tabindex="-1">
    <header class="row-between">
      <RouterLink v-if="session" to="/denik" aria-label="Gym Decoded – domů"><BrandHorizontal /></RouterLink>
      <!-- The home page is a static file outside the SPA. -->
      <a v-else href="/" aria-label="Gym Decoded – domů"><BrandHorizontal /></a>
      <AppButton variant="secondary" :to="session ? '/nastaveni' : '/prihlaseni'">{{ session ? 'Zpět do aplikace' : 'Přihlásit se' }}</AppButton>
    </header>
    <nav class="about__breadcrumbs text-body-sm" aria-label="Drobečková navigace">
      <a href="/">Domů</a>
      <span aria-current="page">O aplikaci</span>
    </nav>
    <h1 class="text-heading-sm-m">O aplikaci a zdroje dat</h1>

    <div v-html="sources" />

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

    <section v-if="SUPPORT_EMAIL || STATUS_URL" class="card stack-sm text-body-sm" aria-label="Kontakt">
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

.about__breadcrumbs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-md);
}

.about__breadcrumbs span::before {
  margin-inline-end: var(--space-md);
  content: '/' / '';
}

.about__skip {
  position: absolute;
  z-index: 1;
  top: var(--space-md);
  left: var(--space-md);
  padding: var(--space-md);
  background: var(--color-white);
  transform: translateY(calc(-100% - var(--space-lg)));
}

.about__skip:focus {
  transform: none;
}

.about :deep(section[id]) {
  scroll-margin-top: var(--space-lg);
}
</style>
