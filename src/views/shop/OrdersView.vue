<script setup lang="ts">
import { useRouter } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import { useLoader } from '../../lib/mutation'
import { czk } from '../../lib/format'
import { formatDateTime } from '../../lib/dates'
import { ORDER_STATUS_LABELS } from '../../lib/shop'
import { listOrders } from '../../lib/api/shop'

const router = useRouter()
const orders = useLoader(listOrders)
void orders.reload()
</script>

<template>
  <div class="stack">
    <PageHeader title="Moje objednávky" back="/obchod" back-label="Obchod" />
    <PageState :loading="orders.loading.value" :error="orders.error.value" :empty="!!orders.data.value && !orders.data.value.length" empty-title="Zatím žádné objednávky" empty-text="Objednávky z obchodu najdeš tady." @retry="orders.reload">
      <ul class="list-reset card">
        <li v-for="o in orders.data.value ?? []" :key="o.id" class="list-row">
          <button type="button" class="link-button row-between order-row" @click="router.push(`/obchod/objednavky/${o.id}`)">
            <span class="stack-sm">
              <span class="text-body-md-semibold">{{ o.order_number }}</span>
              <span class="text-body-xs muted">{{ formatDateTime(o.placed_at) }}</span>
            </span>
            <span class="stack-sm order-row__end">
              <span class="badge">{{ ORDER_STATUS_LABELS[o.status] }}</span>
              <span class="text-body-sm">{{ czk(o.total_czk) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </PageState>
  </div>
</template>

<style scoped>
.order-row {
  width: 100%;
  text-align: left;
}

.order-row__end {
  align-items: flex-end;
}
</style>
