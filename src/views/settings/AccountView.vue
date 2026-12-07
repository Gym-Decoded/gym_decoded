<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import { reauthenticate, requestEmailChange, revokeAllSessions, updatePassword, verifyPassword } from '../../lib/api/auth'
import { errorMessage } from '../../lib/errors'
import { useAction } from '../../lib/mutation'
import { signOut, useSession } from '../../lib/session'
import { isEmail, PASSWORD_MIN_LENGTH } from '../../lib/validation'

const router = useRouter()
const { user } = useSession()

// E-mail change: with secure e-mail change on, Supabase sends a confirmation to both the old and the new address.
const newEmail = ref('')
const { busy: emailBusy, error: emailError, run: runEmailChange } = useAction(requestEmailChange, 'E-mail se nepodařilo změnit.')
const emailInfo = ref<string | null>(null)

async function changeEmail() {
  emailError.value = null
  emailInfo.value = null
  const value = newEmail.value.trim().toLowerCase()
  if (!isEmail(value)) {
    emailError.value = 'Zadej platný e-mail.'
    return
  }
  if (value === user.value?.email) {
    emailError.value = 'Tohle už je tvůj současný e-mail.'
    return
  }
  if (await runEmailChange(value, '/nastaveni/ucet')) {
    emailInfo.value = 'Poslali jsme potvrzovací odkazy na současný i nový e-mail. Změna proběhne po potvrzení.'
    newEmail.value = ''
  }
}

// Password change: the current password proves identity; if the server still asks for reauthentication,
// a one-time code is sent by e-mail.
const currentPassword = ref('')
const newPassword = ref('')
const nonce = ref('')
const needsNonce = ref(false)
const passwordBusy = ref(false)
const passwordError = ref<string | null>(null)
const passwordInfo = ref<string | null>(null)

async function changePassword() {
  passwordError.value = null
  passwordInfo.value = null
  if (newPassword.value.length < PASSWORD_MIN_LENGTH) {
    passwordError.value = `Nové heslo musí mít alespoň ${PASSWORD_MIN_LENGTH} znaků.`
    return
  }
  const email = user.value?.email
  if (!email) return
  passwordBusy.value = true
  try {
    if (!needsNonce.value && !(await verifyPassword(email, currentPassword.value))) {
      passwordError.value = 'Současné heslo není správné.'
      return
    }
    try {
      await updatePassword(newPassword.value, needsNonce.value ? nonce.value.trim() : undefined)
    } catch (e) {
      if (needsNonce.value || !(e instanceof Error) || !e.message.includes('reauthentication')) throw e
      await reauthenticate()
      needsNonce.value = true
      passwordInfo.value = 'Poslali jsme ti ověřovací kód e-mailem. Zadej ho a ulož heslo znovu.'
      return
    }
    passwordInfo.value = 'Heslo je změněné.'
    currentPassword.value = ''
    newPassword.value = ''
    nonce.value = ''
    needsNonce.value = false
  } catch (e) {
    passwordError.value = errorMessage(e, 'Heslo se nepodařilo změnit.')
  } finally {
    passwordBusy.value = false
  }
}

const signOutBusy = ref(false)
async function signOutEverywhere() {
  signOutBusy.value = true
  try {
    await revokeAllSessions()
  } catch {
    // The local sign-out below still ends the session on this device.
  } finally {
    await signOut()
    signOutBusy.value = false
    await router.replace('/prihlaseni')
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Účet a zabezpečení" back="/nastaveni" back-label="Nastavení" />
    <form class="card stack-sm" novalidate @submit.prevent="changeEmail">
      <h2 class="text-body-lg-semibold">Přihlašovací e-mail</h2>
      <p class="text-body-sm">Současný e-mail: <strong>{{ user?.email }}</strong></p>
      <p v-if="user?.new_email" class="notice text-body-sm">Čeká na potvrzení: {{ user.new_email }}</p>
      <AppField v-model="newEmail" label="Nový e-mail" type="email" autocomplete="email" :error="emailError" />
      <p v-if="emailInfo" class="success-text text-body-sm" role="status">{{ emailInfo }}</p>
      <AppButton type="submit" :busy="emailBusy">Změnit e-mail</AppButton>
    </form>
    <form class="card stack-sm" novalidate @submit.prevent="changePassword">
      <h2 class="text-body-lg-semibold">Heslo</h2>
      <input type="text" autocomplete="username" :value="user?.email" hidden readonly />
      <AppField v-if="!needsNonce" v-model="currentPassword" label="Současné heslo" type="password" autocomplete="current-password" required />
      <AppField v-model="newPassword" label="Nové heslo" type="password" autocomplete="new-password" :hint="`Alespoň ${PASSWORD_MIN_LENGTH} znaků.`" required />
      <AppField v-if="needsNonce" v-model="nonce" label="Ověřovací kód z e-mailu" inputmode="numeric" autocomplete="one-time-code" required />
      <p v-if="passwordError" class="danger-text text-body-sm" role="alert">{{ passwordError }}</p>
      <p v-if="passwordInfo" class="success-text text-body-sm" role="status">{{ passwordInfo }}</p>
      <AppButton type="submit" :busy="passwordBusy">Změnit heslo</AppButton>
    </form>
    <section class="card stack-sm">
      <h2 class="text-body-lg-semibold">Přihlášená zařízení</h2>
      <p class="text-body-sm">Odhlásí tě na všech zařízeních včetně tohoto.</p>
      <AppButton variant="secondary" :busy="signOutBusy" @click="signOutEverywhere">Odhlásit všude</AppButton>
    </section>
  </div>
</template>
