<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { useSession } from '../../lib/session'
import { contactErrors } from '../../lib/shop'
import { getDefaultAddress, saveAddress, type AddressInput } from '../../lib/api/settings'

const { user, profile } = useSession()
const form = reactive({ full_name: '', email: '', phone: '', street: '', city: '', postal_code: '', country_code: 'CZ' })
const addressId = ref<number | null>(null)

const address = useLoader(async () => {
  const a = await getDefaultAddress()
  addressId.value = a?.id ?? null
  Object.assign(form, {
    full_name: a?.full_name ?? profile.value?.display_name ?? '',
    email: a?.email ?? user.value?.email ?? '',
    phone: a?.phone ?? '',
    street: a?.street ?? '',
    city: a?.city ?? '',
    postal_code: a?.postal_code ?? '',
    country_code: a?.country_code ?? 'CZ',
  })
  return a
})
void address.reload()

const errors = computed(() => contactErrors(form))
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
    const input: AddressInput = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      street: form.street.trim(),
      city: form.city.trim(),
      postal_code: form.postal_code.trim(),
      country_code: form.country_code,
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
        <AppField v-model="form.full_name" label="Jméno a příjmení" autocomplete="name" required :error="showErrors ? errors.full_name : null" />
        <AppField v-model="form.email" label="E-mail" type="email" autocomplete="email" required :error="showErrors ? errors.email : null" />
        <AppField v-model="form.phone" label="Telefon" type="tel" autocomplete="tel" hint="Nepovinné" :error="showErrors ? errors.phone : null" />
        <AppField v-model="form.street" label="Ulice a číslo" autocomplete="street-address" required :error="showErrors ? errors.street : null" />
        <div class="row">
          <AppField v-model="form.city" label="Město" autocomplete="address-level2" required :error="showErrors ? errors.city : null" />
          <AppField v-model="form.postal_code" label="PSČ" inputmode="numeric" autocomplete="postal-code" required :error="showErrors ? errors.postal_code : null" />
        </div>
        <label class="text-body-sm stack-sm">
          Země
          <select v-model="form.country_code" class="select" autocomplete="country">
            <option value="CZ">Česko</option>
            <option value="SK">Slovensko</option>
          </select>
        </label>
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
