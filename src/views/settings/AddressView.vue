<script setup lang="ts">
import { computed, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import ContactAddressFields from '../../components/settings/ContactAddressFields.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { useSession } from '../../lib/session'
import { contactErrors } from '../../lib/shop'
import type { Contact } from '../../lib/api/shop'
import { getDefaultAddress, saveAddress, type AddressInput } from '../../lib/api/settings'

const { user, profile } = useSession()
const form = ref<Contact>({ full_name: '', email: '', phone: '', street: '', city: '', postal_code: '', country_code: 'CZ' })
const addressId = ref<number | null>(null)

const address = useLoader(async () => {
  const a = await getDefaultAddress()
  addressId.value = a?.id ?? null
  form.value = {
    full_name: a?.full_name ?? profile.value?.display_name ?? '',
    email: a?.email ?? user.value?.email ?? '',
    phone: a?.phone ?? '',
    street: a?.street ?? '',
    city: a?.city ?? '',
    postal_code: a?.postal_code ?? '',
    country_code: a?.country_code ?? 'CZ',
  }
  return a
})
void address.reload()

const errors = computed(() => contactErrors(form.value))
const showErrors = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)
const saved = ref(false)

async function save() {
  showErrors.value = true
  saved.value = false
  error.value = null
  if (Object.values(errors.value).some(Boolean)) return
  busy.value = true
  try {
    const f = form.value
    const input: AddressInput = {
      full_name: f.full_name.trim(),
      email: f.email.trim(),
      phone: f.phone.trim() || null,
      street: f.street.trim(),
      city: f.city.trim(),
      postal_code: f.postal_code.trim(),
      country_code: f.country_code,
    }
    const result = await saveAddress(addressId.value, input)
    addressId.value = result.id
    saved.value = true
  } catch (e) {
    // The typed values stay in the form so nothing is lost on failure.
    error.value = errorMessage(e, 'Adresu se nepodařilo uložit. Údaje zůstaly ve formuláři.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Doručovací adresa" back="/nastaveni" back-label="Nastavení" />
    <PageState :loading="address.loading.value && !address.data.value && !addressId" :error="address.error.value" @retry="address.reload">
      <form class="card stack-sm" novalidate @submit.prevent="save">
        <ContactAddressFields v-model="form" :errors="showErrors ? errors : null" stacked-country />
        <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
        <p v-if="saved" class="success-text text-body-sm" role="status">Adresa je uložená a použije se při objednávce.</p>
        <div class="form-actions">
          <AppButton variant="secondary" to="/nastaveni">Zpět bez uložení</AppButton>
          <AppButton type="submit" :busy="busy">Uložit adresu</AppButton>
        </div>
      </form>
    </PageState>
  </div>
</template>
