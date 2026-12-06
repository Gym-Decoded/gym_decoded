<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppField from '../../components/app/AppField.vue'
import AuthButton from '../../components/auth/AuthButton.vue'
import AuthHeader from '../../components/auth/AuthHeader.vue'
import AuthLayout from '../../components/auth/AuthLayout.vue'
import AuthStatusIcon from '../../components/auth/AuthStatusIcon.vue'
import { updatePassword } from '../../lib/api/auth'
import { useAction } from '../../lib/mutation'
import { initSession, useSession } from '../../lib/session'
import { PASSWORD_MIN_LENGTH } from '../../lib/validation'

const router = useRouter()
const { session } = useSession()

const password = ref('')
const repeat = ref('')
const { busy, error, run: savePassword } = useAction(updatePassword, 'Heslo se nepodařilo změnit.')
const ready = ref(false)
const linkError = ref(false)
const done = ref(false)

const mismatch = computed(() => repeat.value.length > 0 && repeat.value !== password.value)

onMounted(async () => {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if (hash.get('error_code')) linkError.value = true
  await initSession()
  ready.value = true
})

async function submit() {
  error.value = null
  if (password.value.length < PASSWORD_MIN_LENGTH) {
    error.value = `Heslo musí mít alespoň ${PASSWORD_MIN_LENGTH} znaků.`
    return
  }
  if (mismatch.value) {
    error.value = 'Hesla se neshodují.'
    return
  }
  if (!(await savePassword(password.value))) return
  password.value = ''
  repeat.value = ''
  done.value = true
}
</script>

<template>
  <AuthLayout>
    <AuthHeader title="Tvůj účet" icon="angle" fallback="/prihlaseni" />

    <section v-if="!ready" class="auth-content" aria-busy="true">
      <p class="auth-text text-body-sm" role="status">Ověřuji odkaz…</p>
    </section>

    <section v-else-if="done" class="auth-content" aria-labelledby="reset-done-title">
      <AuthStatusIcon icon="check" />
      <h2 id="reset-done-title" class="auth-title text-heading-sm-m">Heslo je změněné</h2>
      <p class="auth-text text-body-sm" role="status">Nové heslo platí od teď. Můžeš pokračovat do svého deníku.</p>
      <AuthButton label="Pokračovat do deníku" @click="router.replace('/denik')" />
    </section>

    <section v-else-if="linkError || !session" class="auth-content" aria-labelledby="reset-expired-title">
      <AuthStatusIcon icon="key" />
      <h2 id="reset-expired-title" class="auth-title text-heading-sm-m">Odkaz už neplatí</h2>
      <p class="auth-text text-body-sm" role="alert">Odkaz pro obnovu hesla vypršel nebo už byl použit. Požádej o nový.</p>
      <AuthButton label="Poslat nový odkaz" to="/zapomenute-heslo" />
      <AuthButton variant="text" label="Zpět k přihlášení" to="/prihlaseni" />
    </section>

    <form v-else class="auth-content" novalidate @submit.prevent="submit">
      <AuthStatusIcon icon="key" />
      <h2 class="auth-title text-heading-sm-m">Nastav si nové heslo</h2>
      <p class="auth-text text-body-sm">Heslo musí mít alespoň {{ PASSWORD_MIN_LENGTH }} znaků.</p>
      <AppField v-model="password" appearance="filled" label="Nové heslo" type="password" autocomplete="new-password" placeholder="Vytvoř si heslo" />
      <AppField
        v-model="repeat"
        appearance="filled"
        label="Nové heslo znovu"
        type="password"
        autocomplete="new-password"
        placeholder="Potvrdit heslo"
        :error="mismatch ? 'Hesla se neshodují.' : null"
      />
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <AuthButton type="submit" label="Uložit heslo" :busy="busy" />
    </form>
  </AuthLayout>
</template>
