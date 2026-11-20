<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { getProfileByInviteCode, respondFriendRequest, sendFriendRequest } from '../../lib/api/social'

const route = useRoute()
const code = computed(() => String(route.params.code ?? '').toUpperCase())
const card = useLoader(() => getProfileByInviteCode(code.value))
void card.reload()

const busy = ref(false)
const error = ref<string | null>(null)

async function add() {
  const c = card.data.value
  if (!c) return
  busy.value = true
  error.value = null
  try {
    if (c.relationship === 'request_received' && c.request_id) await respondFriendRequest(c.request_id, true)
    else await sendFriendRequest(c.id)
    await card.reload()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Pozvánka" back="/komunita" back-label="Komunita" />
    <PageState :loading="card.loading.value" :error="card.error.value" :empty="!card.loading.value && !card.error.value && !card.data.value" empty-title="Pozvánka není platná" empty-text="Zkontroluj kód nebo požádej kamaráda o nový odkaz." @retry="card.reload">
      <section v-if="card.data.value" class="card">
        <p class="text-body-lg-semibold">{{ card.data.value.display_name || card.data.value.username }}</p>
        <p class="muted text-body-sm">@{{ card.data.value.username }}</p>
        <p v-if="card.data.value.relationship === 'self'" class="text-body-sm">Tohle je tvoje vlastní pozvánka.</p>
        <p v-else-if="card.data.value.relationship === 'friend'" class="success-text text-body-sm">Už jste přátelé.</p>
        <p v-else-if="card.data.value.relationship === 'request_sent'" class="text-body-sm">Žádost je odeslaná, čeká na přijetí.</p>
        <AppButton v-else :busy="busy" @click="add">{{ card.data.value.relationship === 'request_received' ? 'Přijmout žádost' : 'Poslat žádost o přátelství' }}</AppButton>
        <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
      </section>
    </PageState>
  </div>
</template>
