<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import ShopOrderRow from '../../components/shop/ShopOrderRow.vue'
import ShopPriceSummary from '../../components/shop/ShopPriceSummary.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import AppField from '../../components/app/AppField.vue'
import AppDialog from '../../components/app/AppDialog.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { czk } from '../../lib/format'
import { formatDate, formatDateTime } from '../../lib/dates'
import { ORDER_STATUS_LABELS, canWithdraw } from '../../lib/shop'
import {
  getOrder,
  getSellerInfo,
  listComplaints,
  listWithdrawals,
  submitComplaint,
  submitWithdrawal,
  type ComplaintResolution,
} from '../../lib/api/shop'

const route = useRoute()
const id = computed(() => Number(route.params.id))
const justPlaced = computed(() => route.query.nova === '1')

const data = useLoader(async () => {
  const [order, seller, withdrawals, complaints] = await Promise.all([getOrder(id.value), getSellerInfo(), listWithdrawals(id.value), listComplaints(id.value)])
  return { order, seller, withdrawals, complaints }
})
void data.reload()

const order = computed(() => data.data.value?.order ?? null)
const steps = ['received', 'shipped', 'delivered'] as const
const reached = (step: (typeof steps)[number]) => {
  const o = order.value
  if (!o || o.status === 'cancelled') return false
  return steps.indexOf(step) <= steps.indexOf(o.status as (typeof steps)[number])
}

// Withdrawal (online odstoupení od smlouvy)
const withdrawOpen = ref(false)
const withdrawQty = reactive<Record<number, number>>({})
const withdrawForm = reactive({ bank: '', reason: '' })
const withdrawBusy = ref(false)
const withdrawError = ref<string | null>(null)
const withdrawDone = ref(false)

function openWithdraw() {
  for (const item of order.value?.items ?? []) withdrawQty[item.id] = item.quantity
  withdrawError.value = null
  withdrawDone.value = false
  withdrawOpen.value = true
}

async function sendWithdrawal() {
  const items = Object.entries(withdrawQty)
    .filter(([, q]) => q > 0)
    .map(([itemId, quantity]) => ({ order_item_id: Number(itemId), quantity }))
  if (!items.length) {
    withdrawError.value = 'Vyber alespoň jednu položku.'
    return
  }
  withdrawBusy.value = true
  withdrawError.value = null
  try {
    await submitWithdrawal(id.value, items, withdrawForm.bank.trim(), withdrawForm.reason.trim())
    withdrawDone.value = true
    await data.reload()
  } catch (e) {
    withdrawError.value = errorMessage(e, 'Odstoupení se nepodařilo odeslat.')
  } finally {
    withdrawBusy.value = false
  }
}

// Complaint (reklamace)
const complaintOpen = ref(false)
const complaint = reactive({ itemId: 0, description: '', resolution: 'repair' as ComplaintResolution, custom: '', email: '' })
const complaintBusy = ref(false)
const complaintError = ref<string | null>(null)
const complaintNumber = ref<string | null>(null)

function openComplaint(itemId: number) {
  Object.assign(complaint, { itemId, description: '', resolution: 'repair', custom: '', email: order.value?.contact_email ?? '' })
  complaintError.value = null
  complaintNumber.value = null
  complaintOpen.value = true
}

async function sendComplaint() {
  if (complaint.description.trim().length < 10) {
    complaintError.value = 'Popiš prosím vadu alespoň 10 znaky.'
    return
  }
  complaintBusy.value = true
  complaintError.value = null
  try {
    const result = await submitComplaint(complaint.itemId, complaint.description.trim(), complaint.resolution, complaint.custom.trim(), complaint.email.trim())
    complaintNumber.value = result.complaint_number
    await data.reload()
  } catch (e) {
    complaintError.value = errorMessage(e, 'Reklamaci se nepodařilo odeslat.')
  } finally {
    complaintBusy.value = false
  }
}

const RESOLUTIONS: { value: ComplaintResolution; label: string }[] = [
  { value: 'repair', label: 'Oprava' },
  { value: 'replacement', label: 'Výměna' },
  { value: 'discount', label: 'Sleva z ceny' },
  { value: 'withdrawal', label: 'Odstoupení od smlouvy' },
  { value: 'other', label: 'Jiné' },
]
</script>

<template>
  <div class="stack">
    <PageState :loading="data.loading.value && !data.data.value" :error="data.error.value" :empty="!!data.data.value && !order" empty-title="Objednávka nebyla nalezena" @retry="data.reload">
      <template v-if="order">
        <PageHeader :title="`Objednávka ${order.order_number}`" back="/obchod/objednavky" back-label="Moje objednávky" />
        <p v-if="justPlaced" class="notice text-body-sm" role="status">
          Děkujeme, objednávku jsme přijali. Potvrzení posíláme na {{ order.contact_email }}. Platíš při převzetí {{ czk(order.total_czk) }}.
        </p>
        <div class="grid-2">
          <section class="card stack-sm" aria-labelledby="status-heading">
            <h2 id="status-heading" class="text-body-lg-semibold">Stav: {{ ORDER_STATUS_LABELS[order.status] }}</h2>
            <ol v-if="order.status !== 'cancelled'" class="list-reset row" aria-label="Průběh objednávky">
              <li v-for="s in steps" :key="s" class="badge" :class="{ 'badge--ready': reached(s) }" :aria-current="order.status === s ? 'step' : undefined">
                {{ ORDER_STATUS_LABELS[s] }}
              </li>
            </ol>
            <p class="text-body-sm">Objednáno {{ formatDateTime(order.placed_at) }}</p>
            <p v-if="order.estimated_delivery_from && order.status !== 'delivered' && order.status !== 'cancelled'" class="text-body-sm">
              Odhad doručení {{ formatDate(order.estimated_delivery_from) }}–{{ formatDate(order.estimated_delivery_to ?? order.estimated_delivery_from) }}
            </p>
            <div v-if="order.tracking_number" class="text-body-sm">
              Zásilka {{ order.carrier ? `(${order.carrier})` : '' }}: <strong>{{ order.tracking_number }}</strong>
              <a v-if="order.tracking_url" :href="order.tracking_url" target="_blank" rel="noopener noreferrer"> Sledovat zásilku</a>
            </div>
            <ul class="list-reset text-body-xs muted" aria-label="Historie stavů">
              <li v-for="h in order.history" :key="h.created_at + h.status">{{ formatDateTime(h.created_at) }} – {{ ORDER_STATUS_LABELS[h.status] }}<template v-if="h.note">: {{ h.note }}</template></li>
            </ul>
            <h3 class="text-body-md-semibold">Doručovací údaje</h3>
            <address class="text-body-sm">
              {{ order.contact_name }}<br />{{ order.street }}<br />{{ order.postal_code }} {{ order.city }}, {{ order.country_code }}<br />{{ order.contact_email }}
            </address>
          </section>
          <section class="card stack-sm" aria-labelledby="items-heading">
            <h2 id="items-heading" class="text-body-lg-semibold">Zboží</h2>
            <ul class="list-reset">
              <li v-for="item in order.items" :key="item.id" class="stack-sm">
                <ShopOrderRow :title="item.product_name" :detail="`${item.color_label} · ${item.size} · ${item.quantity} ks`" :value="czk(item.unit_price_czk * item.quantity)" />
                <AppButton v-if="order.status === 'delivered'" variant="text" @click="openComplaint(item.id)">Reklamovat</AppButton>
              </li>
            </ul>
            <ShopPriceSummary title="Celkem (dobírka)" :items="order.items_total_czk" :shipping="order.shipping_czk + order.payment_fee_czk" />
            <AppButton v-if="canWithdraw(order)" variant="secondary" @click="openWithdraw">Odstoupit od smlouvy</AppButton>
            <p v-for="w in data.data.value?.withdrawals ?? []" :key="w.id" class="text-body-xs">Odstoupení přijato {{ formatDateTime(w.created_at) }} (stav: {{ w.status }})</p>
            <p v-for="c in data.data.value?.complaints ?? []" :key="c.id" class="text-body-xs">Reklamace {{ c.complaint_number }} přijata {{ formatDateTime(c.created_at) }} (stav: {{ c.status }})</p>
          </section>
        </div>
        <section v-if="data.data.value?.seller" class="card text-body-sm" aria-labelledby="seller-heading">
          <h2 id="seller-heading" class="text-body-md-semibold">Prodávající</h2>
          <p v-if="data.data.value.seller.seller_name">{{ data.data.value.seller.seller_name }}<template v-if="data.data.value.seller.company_id">, IČO {{ data.data.value.seller.company_id }}</template></p>
          <p v-if="data.data.value.seller.support_email">E-mail: <a :href="`mailto:${data.data.value.seller.support_email}`">{{ data.data.value.seller.support_email }}</a></p>
          <p v-if="data.data.value.seller.support_phone">Telefon: {{ data.data.value.seller.support_phone }}</p>
          <p v-if="data.data.value.seller.returns_address">Adresa pro vrácení: {{ data.data.value.seller.returns_address }}</p>
          <p class="muted">
            <RouterLink to="/o-aplikaci#obchodni-podminky">Obchodní podmínky, vrácení zboží a reklamace</RouterLink>
          </p>
        </section>
      </template>
    </PageState>

    <AppDialog v-model:open="withdrawOpen" title="Odstoupení od smlouvy" description="Zboží můžeš vrátit do 14 dnů od převzetí bez udání důvodu." size="md">
      <p v-if="withdrawDone" class="success-text text-body-sm" role="status">Odstoupení jsme přijali. Potvrzení posíláme e-mailem.</p>
      <form v-else class="stack-sm" @submit.prevent="sendWithdrawal">
        <fieldset class="stack-sm">
          <legend class="text-body-sm-semibold">Vracené zboží</legend>
          <label v-for="item in order?.items ?? []" :key="item.id" class="row text-body-sm">
            <input v-model.number="withdrawQty[item.id]" type="number" min="0" :max="item.quantity" class="select" style="width: 72px" />
            {{ item.product_name }} · {{ item.color_label }} · {{ item.size }} (max {{ item.quantity }})
          </label>
        </fieldset>
        <AppField v-model="withdrawForm.bank" label="Číslo účtu pro vrácení peněz" hint="Např. 123456789/0100" autocomplete="off" />
        <AppField v-model="withdrawForm.reason" label="Důvod (nepovinné)" multiline :maxlength="2000" />
        <p v-if="withdrawError" class="danger-text text-body-sm" role="alert">{{ withdrawError }}</p>
        <AppButton type="submit" :busy="withdrawBusy">Odeslat odstoupení</AppButton>
      </form>
    </AppDialog>

    <AppDialog v-model:open="complaintOpen" title="Reklamace zboží" size="md">
      <p v-if="complaintNumber" class="success-text text-body-sm" role="status">Reklamaci {{ complaintNumber }} jsme přijali. Potvrzení posíláme e-mailem.</p>
      <form v-else class="stack-sm" @submit.prevent="sendComplaint">
        <AppField v-model="complaint.description" label="Popis vady" multiline required :maxlength="4000" />
        <label class="text-body-sm">
          Požadované řešení
          <select v-model="complaint.resolution" class="select">
            <option v-for="r in RESOLUTIONS" :key="r.value" :value="r.value">{{ r.label }}</option>
          </select>
        </label>
        <AppField v-if="complaint.resolution === 'other'" v-model="complaint.custom" label="Upřesnění" />
        <AppField v-model="complaint.email" label="Kontaktní e-mail" type="email" autocomplete="email" />
        <p v-if="complaintError" class="danger-text text-body-sm" role="alert">{{ complaintError }}</p>
        <AppButton type="submit" :busy="complaintBusy">Odeslat reklamaci</AppButton>
      </form>
    </AppDialog>
  </div>
</template>
