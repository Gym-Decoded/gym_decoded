<script setup lang="ts">
import { ref } from 'vue'
import AppField from '../../components/app/AppField.vue'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthHeader from '../../components/auth/AuthHeader.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import AuthStatusIcon from '../../components/auth/AuthStatusIcon.vue'
import { requestPasswordReset } from '../../lib/api/auth'
import { errorMessage, isNetworkError } from '../../lib/errors'
import { isEmail } from '../../lib/validation'

const email = ref('')
const busy = ref(false)
const sent = ref(false)
const resent = ref(false)
const error = ref<string | null>(null)

async function send(): Promise<boolean> {
  error.value = null
  const address = email.value.trim()
  if (!address) {
    error.value = 'Nejdřív doplň e-mail svého účtu.'
    return false
  }
  if (!isEmail(address)) {
    error.value = 'Zadej platný e-mail.'
    return false
  }
  busy.value = true
  try {
    await requestPasswordReset(address, '/nove-heslo')
  } catch (e) {
    // Only transport errors are shown; unknown addresses get the same neutral confirmation.
    if (isNetworkError(e) || (e as { status?: number }).status === 429) {
      error.value = errorMessage(e)
      return false
    }
  } finally {
    busy.value = false
  }
  return true
}

async function submit() {
  resent.value = false
  sent.value = await send()
}

async function resend() {
  resent.value = await send()
}
</script>

<template>
  <AuthLayout>
    <AuthHeader title="Tvůj účet" icon="angle" fallback="/prihlaseni" />

    <section v-if="sent" class="auth-content" aria-labelledby="forgot-sent-title">
      <AuthStatusIcon icon="mail" />
      <h2 id="forgot-sent-title" class="auth-title text-heading-sm-m">Zkontroluj svůj e-mail</h2>
      <p class="auth-text text-body-sm">Pokud pro zadaný e-mail existuje účet, najdeš ve schránce odkaz pro obnovení hesla.</p>
      <p class="auth-text text-body-xs">Zkontroluj i složku Spam nebo Hromadné.</p>
      <AuthButton label="Zpět k přihlášení" to="/prihlaseni" />
      <AuthButton variant="text" label="Odeslat odkaz znovu" :busy="busy" @click="resend" />
      <p v-if="resent" class="auth-text text-body-xs" role="status">Požadavek na nový odkaz byl přijat.</p>
      <p v-if="error" class="danger-text text-body-xs forgot__center" role="alert">{{ error }}</p>
    </section>

    <form v-else class="auth-content" novalidate @submit.prevent="submit">
      <AuthStatusIcon icon="key" />
      <h2 class="auth-title text-heading-sm-m">Zapomenuté heslo?</h2>
      <p class="auth-text text-body-sm">Zadej e-mail svého účtu. Pošleme ti odkaz pro nastavení nového hesla.</p>
      <AppField
        v-model="email"
        appearance="filled"
        label="E-mail"
        type="email"
        autocomplete="email"
        inputmode="email"
        placeholder="tvuj@email.cz"
        :error="error"
      />
      <AuthButton type="submit" label="Odeslat odkaz" :busy="busy" />
      <AuthButton variant="text" label="Zpět k přihlášení" to="/prihlaseni" />
    </form>
  </AuthLayout>
</template>

<style scoped>
.forgot__center {
  text-align: center;
}
</style>
