<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AppButton from '../app/AppButton.vue'
import AppField from '../app/AppField.vue'
import PageState from '../app/PageState.vue'
import { changeReferralCode, getReferralStatus } from '../../lib/api/settings'
import { errorMessage } from '../../lib/errors'
import { useLoader } from '../../lib/mutation'
import { loadProfile, useSession } from '../../lib/session'

const { userId } = useSession()
const { data: status, loading, error: loadError, reload } = useLoader(getReferralStatus)
const referral = ref('')
const editing = ref(false)
const busy = ref(false)
const error = ref('')
const saved = ref('')
const nextDate = computed(() => status.value?.next_change_at
  ? new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'long', timeZone: 'Europe/Prague' }).format(new Date(status.value.next_change_at))
  : null)
let poll: number | undefined

function refresh() {
  if (document.visibilityState === 'visible' && !loading.value && !busy.value) void reload()
}

onMounted(() => {
  void reload()
  document.addEventListener('visibilitychange', refresh)
  poll = window.setInterval(refresh, 30_000)
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', refresh)
  window.clearInterval(poll)
})

function startEdit() {
  referral.value = ''
  error.value = ''
  saved.value = ''
  editing.value = true
}

async function submit() {
  const account = userId.value
  if (!account || !status.value || busy.value || loading.value || nextDate.value) return
  const code = referral.value.trim().toUpperCase()
  error.value = ''
  saved.value = ''
  if (!/^[A-Z0-9-]{3,32}$/.test(code)) {
    error.value = 'Kód má 3–32 znaků: písmena, číslice nebo pomlčka.'
    return
  }
  busy.value = true
  const previous = status.value.code
  try {
    const response = await changeReferralCode(code, previous)
    if (userId.value !== account) return
    status.value = response.status
    switch (response.result) {
      case 'applied':
        saved.value = previous ? 'Doporučovací kód jsme změnili.' : 'Doporučovací kód jsme uložili.'
        editing.value = false
        referral.value = ''
        void loadProfile(true).catch(() => undefined)
        break
      case 'unchanged':
        error.value = 'Tento kód už používáš.'
        break
      case 'invalid':
        error.value = 'Kód neplatí nebo už byl vyčerpán.'
        break
      case 'stale':
        error.value = 'Tvůj kód se mezitím změnil. Zkontroluj aktuální stav a zkus to znovu.'
        break
      case 'limited':
        error.value = 'Tento měsíc už jsi kód měnil/a.'
        break
    }
  } catch (cause) {
    if (userId.value === account) error.value = errorMessage(cause, 'Kód se nepodařilo uložit.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="card stack-sm" aria-labelledby="referral-heading">
    <h2 id="referral-heading" class="text-body-lg-semibold">Doporučovací kód</h2>
    <PageState :loading="loading && !status" :error="!status ? loadError : null" loading-text="Načítám doporučovací kód…" @retry="reload">
      <template v-if="status">
        <p v-if="status.code" class="text-body-sm">Použitý kód: <strong>{{ status.code }}</strong></p>
        <p v-if="status.archived" class="muted text-body-sm">Správce tento kód smazal. V profilu zůstává jako záznam o použití.</p>
        <p v-if="nextDate" class="muted text-body-sm">Další změna je možná od {{ nextDate }}.</p>
        <p v-else-if="status.code" class="muted text-body-sm">Kód můžeš změnit jednou za kalendářní měsíc.</p>

        <div v-if="status.code && !editing && !nextDate" class="row">
          <AppButton variant="secondary" @click="startEdit">Změnit kód</AppButton>
        </div>
        <form v-if="(!status.code || editing) && !nextDate" class="stack-sm" @submit.prevent="submit">
          <AppField v-model="referral" :label="status.code ? 'Nový doporučovací kód' : 'Doporučovací kód'"
            autocomplete="off" :maxlength="32" :disabled="busy" required />
          <div class="row">
            <AppButton type="submit" variant="secondary" :busy="busy" :disabled="loading">{{ status.code ? 'Uložit nový kód' : 'Použít kód' }}</AppButton>
            <AppButton v-if="status.code" variant="text" :disabled="busy" @click="editing = false">Zrušit</AppButton>
          </div>
        </form>
        <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
        <p v-if="saved" class="success-text text-body-sm" role="status">{{ saved }}</p>
      </template>
    </PageState>
  </section>
</template>
