<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import SettingsNavigationRow from '../../components/settings/SettingsNavigationRow.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import UserAvatar from '../../components/app/UserAvatar.vue'
import { signOut, useSession } from '../../lib/session'
import { useTheme, type ThemePreference } from '../../lib/theme'
import { STATUS_URL, SUPPORT_EMAIL } from '../../lib/config'

const router = useRouter()
const { profile, user } = useSession()
const { preference: theme, setThemePreference } = useTheme()
const busy = ref(false)

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Systém' },
  { value: 'light', label: 'Světlý' },
  { value: 'dark', label: 'Tmavý' },
]

const ROWS = [
  { to: '/nastaveni/profil', title: 'Profil a tělesné údaje', subtitle: 'Profilová fotka, jméno, cíle a tělesné údaje' },
  { to: '/nastaveni/cile', title: 'Výživové cíle', subtitle: 'Kalorie, makra a pitný režim' },
  { to: '/nastaveni/regenerace', title: 'Regenerace', subtitle: 'Výchozí odpočet mezi tréninky' },
  { to: '/nastaveni/pripominky', title: 'Připomínky', subtitle: 'Jídlo, pití, trénink a denní kontrola' },
  { to: '/nastaveni/souhlasy', title: 'Soukromí a souhlasy', subtitle: 'Personalizace, cookies a dokumenty' },
  { to: '/nastaveni/adresa', title: 'Doručovací adresa', subtitle: 'Pro objednávky z obchodu' },
  { to: '/nastaveni/ucet', title: 'Účet a zabezpečení', subtitle: 'E-mail a heslo' },
  { to: '/nastaveni/data', title: 'Moje data', subtitle: 'Export dat a smazání účtu' },
  { to: '/nastaveni/trener', title: 'Trenérská spolupráce', subtitle: 'Přidat trenéra, spravovat přístup nebo zapnout trenérský režim' },
  { to: '/komunita/sdileni', title: 'Sdílení s přáteli', subtitle: 'Žádosti o přátelství a sdílené statistiky' },
  { to: '/o-aplikaci', title: 'O aplikaci', subtitle: 'Podmínky, ochrana soukromí a zdroje dat' },
]

async function logout() {
  busy.value = true
  try {
    await signOut()
    await router.replace('/prihlaseni')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Nastavení" back="/denik" back-label="Deník">
      <div class="row">
        <UserAvatar :src="profile?.avatar_url" :name="profile?.display_name || profile?.username" />
        <p class="text-body-sm muted">{{ profile?.display_name ?? profile?.username }} · {{ user?.email }}</p>
      </div>
    </PageHeader>
    <nav aria-label="Nastavení">
      <ul class="list-reset stack-sm">
        <li v-for="row in ROWS" :key="row.to">
          <SettingsNavigationRow :title="row.title" :subtitle="row.subtitle" @click="router.push(row.to)" />
        </li>
      </ul>
    </nav>
    <section class="card" aria-labelledby="theme-title">
      <h2 id="theme-title" class="text-body-md-semibold">Vzhled</h2>
      <div class="settings__theme" role="radiogroup" aria-labelledby="theme-title">
        <label v-for="option in THEMES" :key="option.value" class="settings__theme-option text-body-sm-semibold">
          <input
            type="radio"
            name="theme"
            class="visually-hidden"
            :value="option.value"
            :checked="theme === option.value"
            @change="setThemePreference(option.value)"
          />
          {{ option.label }}
        </label>
      </div>
    </section>
    <section v-if="SUPPORT_EMAIL || STATUS_URL" class="card stack-sm text-body-sm" aria-label="Podpora">
      <p v-if="SUPPORT_EMAIL">Potřebuješ pomoc? Napiš na <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>.</p>
      <p v-if="STATUS_URL"><a :href="STATUS_URL" target="_blank" rel="noopener noreferrer">Stav služby</a></p>
    </section>
    <AppButton variant="secondary" :busy="busy" @click="logout">Odhlásit se</AppButton>
  </div>
</template>

<style scoped>
/* Segmented control: Systém / Světlý / Tmavý. */
.settings__theme {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-xs);
  padding: var(--space-xs);
  border-radius: var(--radius-md);
  background: var(--color-neutral-200);
}

.settings__theme-option {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  border-radius: 6px;
  color: var(--color-neutral-strong);
  cursor: pointer;
}

@media (prefers-reduced-motion: no-preference) {
  .settings__theme-option {
    transition: background-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
  }
}

.settings__theme-option:has(:checked) {
  background: var(--color-surface);
  box-shadow: 0 1px 3px rgb(16 24 40 / 12%);
  color: var(--color-black-800);
}

:root[data-theme='dark'] .settings__theme-option:has(:checked) {
  background: var(--color-neutral-main);
}

.settings__theme-option:has(:focus-visible) {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
