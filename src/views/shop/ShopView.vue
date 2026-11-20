<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import ShopCollectionHeader from '../../components/shop/ShopCollectionHeader.vue'
import ShopProductCard from '../../components/shop/ShopProductCard.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useLoader } from '../../lib/mutation'
import { asColor, defaultColor, isKnownProduct } from '../../lib/shop'
import { getCatalog, getCollections, getShopStatus } from '../../lib/api/shop'

const router = useRouter()
const data = useLoader(async () => {
  const [products, collections, status] = await Promise.all([getCatalog(), getCollections(), getShopStatus()])
  return { products: products.filter((p) => isKnownProduct(p.slug)), collections, status }
})
void data.reload()

const sections = computed(() =>
  (data.data.value?.collections ?? []).map((c) => ({
    ...c,
    products: (data.data.value?.products ?? []).filter((p) => p.collections.includes(c.slug)).slice(0, 4),
  })),
)
</script>

<template>
  <div class="stack">
    <PageHeader title="Obchod">
      <template #actions>
        <AppButton variant="secondary" to="/obchod/kosik">Košík</AppButton>
        <AppButton variant="text" to="/obchod/objednavky">Moje objednávky</AppButton>
      </template>
    </PageHeader>
    <p v-if="data.data.value && !data.data.value.status.sales_enabled" class="notice notice--warning text-body-sm" role="status">
      Obchod je zatím ve zkušebním režimu. Zboží si můžeš prohlédnout a vložit do košíku, objednávky se spustí po potvrzení prodeje.
    </p>
    <PageState :loading="data.loading.value" :error="data.error.value" :empty="!sections.length" empty-title="Obchod je zatím prázdný" @retry="data.reload">
      <section v-for="s in sections" :key="s.slug" class="stack-sm" :aria-label="s.name">
        <ShopCollectionHeader :title="s.name" :description="s.description ?? ''" :href="`/obchod/kolekce/${s.slug}`" action-label="Zobrazit vše" @show-all.prevent="router.push(`/obchod/kolekce/${s.slug}`)" />
        <p v-if="!s.products.length" class="muted text-body-sm">V kolekci zatím nic není.</p>
        <ul v-else class="list-reset shop-grid">
          <li v-for="p in s.products" :key="p.slug">
            <ShopProductCard
              :product="p.slug as never"
              :color="asColor(defaultColor(p)?.code)"
              :description="p.description ?? ''"
              :price="p.price_czk"
              @open="router.push(`/obchod/produkt/${p.slug}`)"
            />
          </li>
        </ul>
      </section>
    </PageState>
  </div>
</template>

<style scoped>
.shop-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: var(--space-lg);
}
</style>
