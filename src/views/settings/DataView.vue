<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { supabase } from '../../utils/supabase'
import { errorMessage } from '../../lib/errors'
import { signOut, useSession } from '../../lib/session'
import { deleteMyAccount, exportMyData } from '../../lib/api/settings'

const router = useRouter()
const { user, userId, today } = useSession()

const exportBusy = ref(false)
const exportError = ref<string | null>(null)

async function download() {
  exportError.value = null
  exportBusy.value = true
  try {
    const data = await exportMyData()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gym-decoded-export-${today()}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) {
    exportError.value = errorMessage(e, 'Export se nepodařilo připravit.')
  } finally {
    exportBusy.value = false
  }
}

const dialogOpen = ref(false)
const password = ref('')
const confirmation = ref('')
const deleteBusy = ref(false)
const deleteError = ref<string | null>(null)

function openDelete() {
  password.value = ''
  confirmation.value = ''
  deleteError.value = null
  dialogOpen.value = true
}

async function remove() {
  if (deleteBusy.value) return
  deleteError.value = null
  if (confirmation.value.trim() !== 'SMAZAT') {
    deleteError.value = 'Pro potvrzení napiš SMAZAT.'
    return
  }
  const email = user.value?.email
  const accountId = userId.value
  if (!email || !accountId) return
  deleteBusy.value = true
  try {
    // A fresh sign-in proves identity; the server accepts deletion only within 10 minutes of it.
    const check = await supabase.auth.signInWithPassword({ email, password: password.value })
    if (check.error || !check.data.session || check.data.session.user.id !== accountId) {
      deleteError.value = 'Heslo není správné.'
      return
    }
    await deleteMyAccount(check.data.session.access_token)
    dialogOpen.value = false
    if (userId.value === accountId) await signOut()
    if (!userId.value) await router.replace({ path: '/prihlaseni', query: { reason: 'deleted' } })
  } catch (e) {
    deleteError.value = errorMessage(e, 'Mazání účtu se nepodařilo dokončit. Zkus to prosím znovu.')
  } finally {
    deleteBusy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Moje data" back="/nastaveni" back-label="Nastavení" />
    <section class="card stack-sm" aria-labelledby="export-heading">
      <h2 id="export-heading" class="text-body-lg-semibold">Export dat</h2>
      <p class="text-body-sm">
        Stáhneš soubor JSON s profilem, cíli, deníkem jídla a pití, hmotností, aktivitami, tréninky, připomínkami, souhlasy, přátelstvími,
        nastavením sdílení a objednávkami. Data ostatních lidí export neobsahuje.
      </p>
      <p v-if="exportError" class="danger-text text-body-sm" role="alert">{{ exportError }}</p>
      <AppButton :busy="exportBusy" @click="download">Stáhnout moje data</AppButton>
    </section>
    <section class="card stack-sm" aria-labelledby="delete-heading">
      <h2 id="delete-heading" class="text-body-lg-semibold">Smazat účet</h2>
      <p class="text-body-sm">
        Natrvalo smaže profil, @handle, deník, tréninky, soubory, přátelství i objednávky. Po smazání tě odhlásíme.
      </p>
      <AppButton variant="danger" @click="openDelete">Smazat účet</AppButton>
    </section>

    <AppDialog v-model:open="dialogOpen" title="Opravdu smazat účet?" description="Pro ověření zadej heslo a napiš SMAZAT.">
      <form class="stack-sm" novalidate @submit.prevent="remove">
        <input type="text" autocomplete="username" :value="user?.email" hidden readonly />
        <AppField v-model="password" label="Heslo" type="password" autocomplete="current-password" required />
        <AppField v-model="confirmation" label="Napiš SMAZAT" autocomplete="off" required />
        <p v-if="deleteError" class="danger-text text-body-sm" role="alert">{{ deleteError }}</p>
        <div class="form-actions">
          <AppButton variant="secondary" :disabled="deleteBusy" @click="dialogOpen = false">Zrušit</AppButton>
          <AppButton type="submit" variant="danger" :busy="deleteBusy">Smazat účet natrvalo</AppButton>
        </div>
      </form>
    </AppDialog>
  </div>
</template>
