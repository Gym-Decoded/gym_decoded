<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import ShopOrderRow from '../../components/shop/ShopOrderRow.vue'
import ShopPriceSummary from '../../components/shop/ShopPriceSummary.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import { useLoader, useMutation } from '../../lib/mutation'
import { czk } from '../../lib/format'
import { useSession } from '../../lib/session'
import { getDefaultAddress } from '../../lib/api/settings'
import { getCart, getShopStatus, placeOrder, type Contact } from '../../lib/api/shop'
import { contactErrors } from '../../lib/shop'

const router = useRouter()
const { user, profile } = useSession()

const contact = reactive<Contact>({ full_name: '', email: '', phone: '', street: '', city: '', postal_code: '', country_code: 'CZ' })
const saveForNextTime = ref(true)
const editing = ref(false)

const data = useLoader(async () => {
  const [cart, status, address] = await Promise.all([getCart(), getShopStatus(), getDefaultAddress()])
  if (address) {
    Object.assign(contact, {
      full_name: address.full_name,
      email: address.email,
      phone: address.phone ?? '',
      street: address.street,
      city: address.city,
      postal_code: address.postal_code,
      country_code: address.country_code,
    })
    saveForNextTime.value = false
  } else {
    contact.full_name = profile.value?.display_name ?? ''
    contact.email = user.value?.email ?? ''
    editing.value = true
  }
  return { cart, salesEnabled: status.sales_enabled }
})
void data.reload()

const errors = computed(() => contactErrors(contact))
const showErrors = ref(false)
const valid = computed(() => Object.values(errors.value).every((e) => !e))

const order = useMutation((requestId: string, total: number) => placeOrder(requestId, { ...contact }, total, saveForNextTime.value))

async function submit() {
  showErrors.value = true
  if (!valid.value) {
    editing.value = true
    return
  }
  const cart = data.data.value?.cart
  if (!cart) return
  const result = await order.run(cart.total_czk)
  if (result) {
    await router.replace({ path: `/obchod/objednavky/${result.id}`, query: { nova: '1' } })
  } else if (order.error.value) {
    // A changed price or availability is shown with the refreshed summary.
    await data.reload()
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Objednávka" back="/obchod/kosik" back-label="Košík" />
    <PageState :loading="data.loading.value && !data.data.value" :error="data.error.value" :empty="!!data.data.value && !data.data.value.cart.items.length" empty-title="Košík je prázdný" @retry="data.reload">
      <form v-if="data.data.value" class="grid-2" novalidate @submit.prevent="submit">
        <section class="card stack-sm" aria-labelledby="contact-heading">
          <div class="row-between">
            <h2 id="contact-heading" class="text-body-lg-semibold">Doručení na adresu</h2>
            <AppButton v-if="!editing" variant="text" @click="editing = true">Upravit údaje</AppButton>
          </div>
          <template v-if="editing">
            <AppField v-model="contact.full_name" label="Jméno a příjmení" autocomplete="name" required :error="showErrors ? errors.full_name : null" />
            <AppField v-model="contact.email" label="E-mail" type="email" autocomplete="email" required :error="showErrors ? errors.email : null" />
            <AppField v-model="contact.phone" label="Telefon" type="tel" autocomplete="tel" hint="Nepovinné, pro kurýra." :error="showErrors ? errors.phone : null" />
            <AppField v-model="contact.street" label="Ulice a číslo" autocomplete="street-address" required :error="showErrors ? errors.street : null" />
            <div class="row">
              <AppField v-model="contact.city" label="Obec" autocomplete="address-level2" required :error="showErrors ? errors.city : null" />
              <AppField v-model="contact.postal_code" label="PSČ" inputmode="numeric" autocomplete="postal-code" required :error="showErrors ? errors.postal_code : null" />
            </div>
            <label class="text-body-sm">
              Země
              <select v-model="contact.country_code" class="select" autocomplete="country">
                <option value="CZ">Česko</option>
                <option value="SK">Slovensko</option>
              </select>
            </label>
            <label class="row text-body-sm"><input v-model="saveForNextTime" type="checkbox" /> Uložit adresu pro příští objednávky</label>
          </template>
          <address v-else class="text-body-sm">
            {{ contact.full_name }}<br />
            {{ contact.street }}<br />
            {{ contact.postal_code }} {{ contact.city }}, {{ contact.country_code === 'SK' ? 'Slovensko' : 'Česko' }}<br />
            {{ contact.email }}<template v-if="contact.phone"><br />{{ contact.phone }}</template>
          </address>
          <p class="text-body-sm">Platba: <strong>dobírka</strong> – zaplatíš při převzetí zásilky.</p>
        </section>
        <section class="card stack-sm" aria-labelledby="summary-heading">
          <h2 id="summary-heading" class="text-body-lg-semibold">Souhrn</h2>
          <ul class="list-reset">
            <li v-for="item in data.data.value.cart.items" :key="item.id">
              <ShopOrderRow :title="item.name" :detail="`${item.color_label} · ${item.size} · ${item.quantity} ks`" :value="czk(item.unit_price_czk * item.quantity)" />
            </li>
          </ul>
          <ShopPriceSummary title="Celkem" :items="data.data.value.cart.items_total_czk" :shipping="data.data.value.cart.shipping_czk + data.data.value.cart.payment_fee_czk" />
          <p class="text-body-xs muted">
            Odesláním objednávky souhlasíš s <RouterLink to="/o-aplikaci#obchodni-podminky">obchodními podmínkami</RouterLink> a bereš na vědomí
            <RouterLink to="/o-aplikaci#soukromi">zpracování osobních údajů</RouterLink>. Objednávka zavazuje k platbě.
          </p>
          <p v-if="!data.data.value.salesEnabled" class="notice notice--warning text-body-sm" role="status">Prodej zatím není spuštěný. Objednávku zatím nelze odeslat.</p>
          <p v-if="order.error.value" class="danger-text text-body-sm" role="alert">{{ order.error.value }}</p>
          <AppButton type="submit" block :busy="order.state.value === 'pending'" :disabled="!data.data.value.salesEnabled">
            Objednat s povinností platby ({{ czk(data.data.value.cart.total_czk) }})
          </AppButton>
        </section>
      </form>
    </PageState>
  </div>
</template>
