<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import SettingsNavigationRow from '../../components/settings/SettingsNavigationRow.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import UserAvatar from '../../components/app/UserAvatar.vue'
import { signOut, useSession } from '../../lib/session'
import { STATUS_URL, SUPPORT_EMAIL } from '../../lib/config'

const router = useRouter()
const { profile, user } = useSession()
const busy = ref(false)

const ROWS = [
  { to: '/nastaveni/profil', title: 'Profil a tělesné údaje', subtitle: 'Profilová fotka, jméno, cíle a tělesné údaje' },
  { to: '/nastaveni/cile', title: 'Výživové cíle', subtitle: 'Kalorie, makra a pitný režim' },
  { to: '/nastaveni/regenerace', title: 'Regenerace', subtitle: 'Výchozí odpočet mezi tréninky' },
  { to: '/nastaveni/pripominky', title: 'Připomínky', subtitle: 'Jídlo, pití, trénink a denní kontrola' },
  { to: '/nastaveni/souhlasy', title: 'Soukromí a souhlasy', subtitle: 'Personalizace, cookies a dokumenty' },
  { to: '/nastaveni/adresa', title: 'Doručovací adresa', subtitle: 'Pro objednávky z obchodu' },
  { to: '/nastaveni/ucet', title: 'Účet a zabezpečení', subtitle: 'E-mail a heslo' },
  { to: '/nastaveni/data', title: 'Moje data', subtitle: 'Export dat a smazání účtu' },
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
    <section v-if="SUPPORT_EMAIL || STATUS_URL" class="card stack-sm text-body-sm" aria-label="Podpora">
      <p v-if="SUPPORT_EMAIL">Potřebuješ pomoc? Napiš na <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>.</p>
      <p v-if="STATUS_URL"><a :href="STATUS_URL" target="_blank" rel="noopener noreferrer">Stav služby</a></p>
    </section>
    <AppButton variant="secondary" :busy="busy" @click="logout">Odhlásit se</AppButton>
  </div>
</template>
