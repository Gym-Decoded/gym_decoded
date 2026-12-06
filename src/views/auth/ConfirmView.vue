<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppField from '../../components/app/AppField.vue'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthCodeInput from '../../components/auth/AuthCodeInput.vue'
import AuthHeader from '../../components/auth/AuthHeader.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import AuthStatusIcon from '../../components/auth/AuthStatusIcon.vue'
import { resendSignupCode, verifySignupCode } from '../../lib/api/auth'
import { errorMessage } from '../../lib/errors'
import { pathWithRedirect } from '../../lib/redirect'
import { useSession } from '../../lib/session'

const route = useRoute()
const { session } = useSession()

const initialEmail = typeof route.query.email === 'string' ? route.query.email : ''
const email = ref(initialEmail)
const code = ref('')
const busy = ref(false)
const info = ref<string | null>(null)
const error = ref<string | null>(null)
const codeInvalid = ref(false)

const confirmed = computed(() => Boolean(session.value))

onMounted(() => {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const errorCode = hash.get('error_code') ?? (typeof route.query.error_code === 'string' ? route.query.error_code : null)
  if (errorCode) {
    error.value =
      errorCode === 'otp_expired'
        ? 'Potvrzovací odkaz vypršel nebo už byl použit. Pošli si nový kód.'
        : 'Potvrzovací odkaz není platný. Pošli si nový kód.'
  }
})

async function verify() {
  error.value = null
  info.value = null
  codeInvalid.value = !/^\d{6}$/.test(code.value)
  if (!email.value.trim()) {
    error.value = 'Zadej e-mail, na který jsme kód poslali.'
    return
  }
  if (codeInvalid.value) {
    error.value = 'Doplň všech šest číslic kódu.'
    return
  }
  busy.value = true
  try {
    await verifySignupCode(email.value.trim(), code.value)
  } catch (e) {
    codeInvalid.value = (e as { status?: number }).status !== 429
    error.value = errorMessage(e, 'Kód není platný nebo vypršel. Pošli si nový.')
  } finally {
    busy.value = false
  }
}

async function resend() {
  error.value = null
  info.value = null
  if (!email.value.trim()) {
    error.value = 'Zadej e-mail, na který máme kód poslat.'
    return
  }
  busy.value = true
  try {
    await resendSignupCode(email.value.trim(), pathWithRedirect('/potvrzeni', route.query.redirect))
    code.value = ''
    info.value = 'Nový ověřovací kód byl odeslán.'
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <AuthHeader title="Vytvořit účet" icon="angle" fallback="/registrace/email" />

    <section v-if="confirmed" class="auth-content" aria-labelledby="confirm-title">
      <AuthStatusIcon icon="check" />
      <h2 id="confirm-title" class="auth-title text-heading-sm-m">E-mail je ověřený!</h2>
      <p class="auth-text text-body-sm">Teď si nastavíme Gym Decoded podle tvých cílů. Zabere to jen chvilku.</p>
      <AuthButton label="Pokračovat k nastavení" :to="pathWithRedirect('/uvod', route.query.redirect)" />
    </section>

    <form v-else class="auth-content" novalidate @submit.prevent="verify">
      <AuthStatusIcon icon="mail" />
      <h2 class="auth-title text-heading-sm-m">Ověř svůj e-mail</h2>
      <p class="auth-text text-body-sm">Na tvůj e-mail jsme poslali šestimístný kód. Zadej ho níže a pokračuj k nastavení účtu.</p>
      <p v-if="initialEmail" class="confirm__email text-body-sm-semibold">{{ initialEmail }}</p>
      <AppField v-else v-model="email" appearance="filled" label="E-mail" type="email" autocomplete="email" inputmode="email" placeholder="tvuj@email.cz" />
      <AuthCodeInput v-model="code" :invalid="codeInvalid" :disabled="busy" />
      <p v-if="error" class="danger-text text-body-xs auth-text-center" role="alert">{{ error }}</p>
      <AuthButton type="submit" label="Ověřit e-mail" :busy="busy" />
      <AuthButton variant="text" label="Poslat kód znovu" :disabled="busy" @click="resend" />
      <p v-if="info" class="success-text text-body-xs auth-text-center" role="status">{{ info }}</p>
    </form>
  </AuthLayout>
</template>

<style scoped>
.confirm__email {
  color: var(--color-primary-900);
  text-align: center;
  overflow-wrap: anywhere;
}

.auth-text-center {
  text-align: center;
}
</style>
