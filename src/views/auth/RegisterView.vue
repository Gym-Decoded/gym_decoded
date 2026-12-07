<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthHeader from '../../components/auth/AuthHeader.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import AuthLegalLinks from '../../components/auth/AuthLegalLinks.vue'
import AuthPrivacyNote from '../../components/auth/AuthPrivacyNote.vue'
import BrandSymbol from '../../components/brand/BrandSymbol.vue'
import { errorMessage } from '../../lib/errors'
import { OAUTH_PROVIDERS, signInWithProvider, type OAuthProvider } from '../../lib/oauth'
import { pathWithRedirect } from '../../lib/redirect'

const route = useRoute()
const error = ref<string | null>(null)

async function provider(id: OAuthProvider) {
  error.value = null
  try {
    await signInWithProvider(id, pathWithRedirect('/uvod', route.query.redirect))
  } catch (e) {
    error.value = errorMessage(e, 'Registrace se nepovedla. Zkus to prosím znovu.')
  }
}
</script>

<template>
  <AuthLayout photo="runner">
    <AuthHeader title="Registrace" fallback="/vitej" />
    <section class="auth-content auth-content--method" aria-labelledby="register-title">
      <BrandSymbol class="auth-badge" :size="56" label="" />
      <h2 id="register-title" class="auth-title text-heading-sm-m">Začni svou cestu<br />s Gym Decoded.</h2>
      <p class="auth-text text-body-sm">Vytvoř si účet a měj svůj pokrok<br />vždy po ruce.</p>
      <AuthButton label="Pokračovat e-mailem" :to="{ path: '/registrace/email', query: route.query }" />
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
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <AuthPrivacyNote />
    </section>
    <footer class="auth-footer">
      <AuthLegalLinks />
      <AuthButton variant="text" label="Máš účet? Přihlásit se" :to="{ path: '/prihlaseni', query: route.query }" />
    </footer>
  </AuthLayout>
</template>

<style scoped>
.auth-content--method {
  gap: var(--space-lg);
}
</style>
