<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppField from '../../components/app/AppField.vue'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthHeader from '../../components/auth/AuthHeader.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import AuthPrivacyNote from '../../components/auth/AuthPrivacyNote.vue'
import { signUp } from '../../lib/api/auth'
import { errorMessage } from '../../lib/errors'
import { pathWithRedirect } from '../../lib/redirect'
import { isEmail, PASSWORD_MIN_LENGTH } from '../../lib/validation'

const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const repeat = ref('')
const busy = ref(false)
const submitted = ref(false)
const error = ref<string | null>(null)

const emailError = computed(() => (submitted.value && !isEmail(email.value.trim()) ? 'Zadej platný e-mail.' : null))
const passwordError = computed(() =>
  submitted.value && password.value.length < PASSWORD_MIN_LENGTH ? `Heslo musí mít alespoň ${PASSWORD_MIN_LENGTH} znaků.` : null,
)
const repeatError = computed(() =>
  submitted.value && !passwordError.value && repeat.value !== password.value ? 'Hesla se neshodují.' : null,
)

async function submit() {
  submitted.value = true
  error.value = null
  if (emailError.value || passwordError.value || repeatError.value) return
  busy.value = true
  const address = email.value.trim()
  let session
  try {
    session = await signUp(address, password.value, pathWithRedirect('/potvrzeni', route.query.redirect))
  } catch (e) {
    error.value = errorMessage(e, 'Registrace se nepovedla. Zkus to prosím znovu.')
    return
  } finally {
    busy.value = false
  }
  password.value = ''
  repeat.value = ''
  // Supabase answers the same way for existing addresses, so the next step never reveals whether an account exists.
  if (session) await router.replace(pathWithRedirect('/uvod', route.query.redirect))
  else await router.replace({ path: '/potvrzeni', query: { email: address, redirect: route.query.redirect } })
}
</script>

<template>
  <AuthLayout photo="food">
    <AuthHeader title="Vytvořit účet" :fallback="{ path: '/registrace', query: route.query }" />
    <form class="auth-content" novalidate @submit.prevent="submit">
      <h2 class="auth-title auth-title--start text-heading-sm-m">Všechno začíná<br />prvním krokem.</h2>
      <AppField
        v-model="email"
        appearance="filled"
        label="E-mail"
        type="email"
        autocomplete="email"
        inputmode="email"
        placeholder="tvuj@email.cz"
        :error="emailError"
      />
      <div class="register__passwords">
        <AppField
          v-model="password"
          appearance="filled"
          label="Heslo"
          type="password"
          autocomplete="new-password"
          placeholder="Vytvoř si heslo"
          :error="passwordError"
        />
        <AppField
          v-model="repeat"
          appearance="filled"
          label="Potvrdit heslo"
          hide-label
          type="password"
          autocomplete="new-password"
          placeholder="Potvrdit heslo"
          :error="repeatError"
        />
      </div>
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <AuthButton type="submit" label="Pokračovat k nastavení" :busy="busy" />
      <AuthPrivacyNote />
    </form>
    <footer class="auth-footer">
      <AuthButton variant="text" label="Zvolit jiný způsob" :to="{ path: '/registrace', query: route.query }" />
    </footer>
  </AuthLayout>
</template>

<style scoped>
.register__passwords {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}
</style>
