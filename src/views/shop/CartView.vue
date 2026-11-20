<script setup lang="ts">
import { computed, ref } from 'vue'
import ShopCartItem from '../../components/shop/ShopCartItem.vue'
import ShopPriceSummary from '../../components/shop/ShopPriceSummary.vue'
import type { ShopSize } from '../../components/shop/shop'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { formatDate } from '../../lib/dates'
import { asColor, isKnownProduct } from '../../lib/shop'
import { getCart, getShopStatus, setCartQuantity, type CartItem } from '../../lib/api/shop'

const cart = useLoader(async () => {
  const [c, status] = await Promise.all([getCart(), getShopStatus()])
  return { ...c, items: c.items.filter((i) => isKnownProduct(i.slug)), salesEnabled: status.sales_enabled }
})
void cart.reload()

const busyId = ref<number | null>(null)
const error = ref<string | null>(null)
const unavailable = computed(() => (cart.data.value?.items ?? []).some((i) => !i.available))

async function change(item: CartItem, quantity: number) {
  error.value = null
  busyId.value = item.id
  try {
    await setCartQuantity(item.id, quantity)
    await cart.reload()
  } catch (e) {
    error.value = errorMessage(e, 'Košík se nepodařilo upravit.')
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <div class="stack">
    <PageHeader title="Košík" back="/obchod" back-label="Obchod" />
    <PageState :loading="cart.loading.value && !cart.data.value" :error="cart.error.value" :empty="!!cart.data.value && !cart.data.value.items.length" empty-title="Košík je prázdný" empty-text="Vyber si něco z kolekcí v obchodě." @retry="cart.reload">
      <div v-if="cart.data.value" class="grid-2">
        <ul class="list-reset stack-sm" aria-label="Zboží v košíku">
          <li v-for="item in cart.data.value.items" :key="item.id" class="stack-sm">
            <ShopCartItem
              :product="item.slug as never"
              :color="asColor(item.color_code)"
              :size="item.size as ShopSize"
              :quantity="item.quantity"
              :price="item.unit_price_czk * item.quantity"
              @remove="change(item, 0)"
            />
            <div class="row">
              <AppButton variant="secondary" :disabled="busyId === item.id || item.quantity <= 1" :aria-label="`Snížit počet ${item.name}`" @click="change(item, item.quantity - 1)">−</AppButton>
              <span class="text-body-sm" aria-live="polite">{{ item.quantity }} ks</span>
              <AppButton variant="secondary" :disabled="busyId === item.id || item.quantity >= 10" :aria-label="`Zvýšit počet ${item.name}`" @click="change(item, item.quantity + 1)">+</AppButton>
              <span v-if="!item.available" class="danger-text text-body-xs">Není skladem v tomto množství</span>
            </div>
          </li>
        </ul>
        <section class="card stack-sm">
          <ShopPriceSummary :items="cart.data.value.items_total_czk" :shipping="cart.data.value.shipping_czk" />
          <p v-if="cart.data.value.payment_fee_czk" class="text-body-xs muted">Včetně poplatku za dobírku.</p>
          <p v-if="cart.data.value.estimated_delivery_from" class="text-body-sm">
            Doručení na adresu, platba při převzetí. Odhad doručení {{ formatDate(cart.data.value.estimated_delivery_from) }}–{{ formatDate(cart.data.value.estimated_delivery_to ?? cart.data.value.estimated_delivery_from) }}.
          </p>
          <p v-if="!cart.data.value.salesEnabled" class="notice notice--warning text-body-sm" role="status">
            Prodej zatím není spuštěný. Objednávku zatím nelze odeslat.
          </p>
          <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
          <AppButton block :disabled="unavailable || !cart.data.value.salesEnabled" to="/obchod/objednavka">Pokračovat k objednávce</AppButton>
        </section>
      </div>
    </PageState>
  </div>
</template>
