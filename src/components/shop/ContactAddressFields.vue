<script setup lang="ts">
import AppField from '../app/AppField.vue'
import type { Contact } from '../../lib/api/shop'
import type { contactErrors } from '../../lib/shop'

withDefaults(
  defineProps<{
    /** Output of contactErrors(); null hides the errors until the first submit. */
    errors: ReturnType<typeof contactErrors> | null
    phoneHint?: string
    cityLabel?: string
    stackedCountry?: boolean
  }>(),
  { phoneHint: 'Nepovinné', cityLabel: 'Město', stackedCountry: false },
)

const contact = defineModel<Contact>({ required: true })
</script>

<template>
  <AppField v-model="contact.full_name" label="Jméno a příjmení" autocomplete="name" required :error="errors?.full_name" />
  <AppField v-model="contact.email" label="E-mail" type="email" autocomplete="email" required :error="errors?.email" />
  <AppField v-model="contact.phone" label="Telefon" type="tel" autocomplete="tel" :hint="phoneHint" :error="errors?.phone" />
  <AppField v-model="contact.street" label="Ulice a číslo" autocomplete="street-address" required :error="errors?.street" />
  <div class="row">
    <AppField v-model="contact.city" :label="cityLabel" autocomplete="address-level2" required :error="errors?.city" />
    <AppField v-model="contact.postal_code" label="PSČ" inputmode="numeric" autocomplete="postal-code" required :error="errors?.postal_code" />
  </div>
  <label class="text-body-sm" :class="{ 'stack-sm': stackedCountry }">
    Země
    <select v-model="contact.country_code" class="select" autocomplete="country">
      <option value="CZ">Česko</option>
      <option value="SK">Slovensko</option>
    </select>
  </label>
</template>
