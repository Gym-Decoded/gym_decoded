<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import WorkoutRecoveryLength from '../../components/workout/WorkoutRecoveryLength.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'
import { loadProfile, useSession } from '../../lib/session'
import { errorMessage } from '../../lib/errors'
import { recoveryLengthLabel } from '../../lib/recovery'
import { updateProfileDetails } from '../../lib/api/settings'

const { userId, details } = useSession()
const days = ref(3)
let filled = false
watchEffect(() => {
  if (filled || !details.value) return
  filled = true
  days.value = Math.max(1, Math.round(details.value.default_recovery_hours / 24))
})

const busy = ref(false)
const error = ref<string | null>(null)
const saved = ref(false)

async function save() {
  error.value = null
  saved.value = false
  busy.value = true
  try {
    await updateProfileDetails(userId.value!, { default_recovery_hours: days.value * 24 })
    await loadProfile(true)
    saved.value = true
  } catch (e) {
    error.value = errorMessage(e, 'Nastavení se nepodařilo uložit.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Regenerace" back="/nastaveni" back-label="Nastavení" />
    <form class="card stack-sm" @submit.prevent="save">
      <p class="text-body-sm">
        Po dokončení tréninku se u sestavy odpočítává, kdy ji můžeš zopakovat. Výchozí délka platí pro všechny sestavy bez vlastního nastavení;
        vlastní délku nastavíš v přehledu konkrétního tréninku.
      </p>
      <WorkoutRecoveryLength v-model="days" label="Výchozí regenerace (dny)" :min="1" :max="14" />
      <p class="text-body-xs muted">Aktuálně: {{ recoveryLengthLabel(days * 24) }}</p>
      <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      <p v-if="saved" class="success-text text-body-sm" role="status">Uloženo.</p>
      <AppButton type="submit" :busy="busy">Uložit</AppButton>
    </form>
  </div>
</template>
