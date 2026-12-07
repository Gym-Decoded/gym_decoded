<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppField from '../../components/app/AppField.vue'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthHeader from '../../components/auth/AuthHeader.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import AuthLegalLinks from '../../components/auth/AuthLegalLinks.vue'
import BrandSymbol from '../../components/brand/BrandSymbol.vue'
import { signIn } from '../../lib/api/auth'
import { errorMessage } from '../../lib/errors'
import { useAction } from '../../lib/mutation'
import { OAUTH_PROVIDERS, signInWithProvider, type OAuthProvider } from '../../lib/oauth'
import { safeRedirect } from '../../lib/redirect'

const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const { busy, error, run: runSignIn } = useAction(signIn, 'Přihlášení se nepovedlo. Zkus to prosím znovu.')

const redirectTarget = () => safeRedirect(route.query.redirect)

async function submit() {
  error.value = null
  if (!email.value.trim() || !password.value) {
    error.value = 'Vyplň e-mail i heslo.'
    return
  }
  if (!(await runSignIn(email.value.trim(), password.value))) return
  password.value = ''
  await router.replace(redirectTarget())
}

async function provider(id: OAuthProvider) {
  error.value = null
  try {
    await signInWithProvider(id, redirectTarget())
  } catch (e) {
    error.value = errorMessage(e, 'Přihlášení se nepovedlo. Zkus to prosím znovu.')
  }
}
</script>

<template>
  <AuthLayout>
    <AuthHeader title="Přihlášení" fallback="/vitej" />
    <form class="auth-content auth-content--login" novalidate @submit.prevent="submit">
      <BrandSymbol class="auth-badge" :size="56" label="" />
      <h2 class="auth-title text-heading-sm-m">Vítej zpátky<br />v Gym Decoded.</h2>
      <p v-if="route.query.reason === 'expired'" class="notice notice--warning text-body-sm">Přihlášení vypršelo. Přihlas se prosím znovu.</p>
      <p v-if="route.query.reason === 'deleted'" class="notice text-body-sm" role="status">Účet byl smazán. Děkujeme, že jsi Gym Decoded používal(a).</p>
      <AppField v-model="email" appearance="filled" label="E-mail" type="email" autocomplete="email" inputmode="email" placeholder="tvuj@email.cz" />
      <AppField v-model="password" appearance="filled" label="Heslo" type="password" autocomplete="current-password" placeholder="Zadej své heslo" />
      <RouterLink to="/zapomenute-heslo" class="login__forgot text-body-xs-semibold">Zapomenuté heslo?</RouterLink>
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <AuthButton type="submit" label="Přihlásit se" :busy="busy" />
      <template v-if="OAUTH_PROVIDERS.length">
        <p class="auth-or text-body-xs">nebo</p>
        <AuthButton
          v-for="p in OAUTH_PROVIDERS"
          :key="p.id"
          variant="secondary"
          :provider-icon="p.id"
          :label="p.label"
          @click="provider(p.id)"
        />
      </template>
    </form>
    <footer class="auth-footer">
      <AuthLegalLinks />
      <AuthButton variant="text" label="Nemáš účet? Zaregistrovat se" :to="{ path: '/registrace', query: route.query }" />
    </footer>
  </AuthLayout>
</template>

<style scoped>
.auth-content--login {
  gap: 14px;
}

.login__forgot {
  display: flex;
  align-items: center;
  align-self: flex-end;
  min-height: 28px;
  color: var(--color-primary-main);
  text-decoration: none;
}
</style>
