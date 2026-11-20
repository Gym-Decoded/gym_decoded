<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ShopProductCard from '../../components/shop/ShopProductCard.vue'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import { useLoader } from '../../lib/mutation'
import { asColor, defaultColor, isKnownProduct } from '../../lib/shop'
import { getCatalog, getCollections } from '../../lib/api/shop'

const route = useRoute()
const router = useRouter()
const slug = computed(() => String(route.params.slug))

const data = useLoader(async () => {
  const [products, collections] = await Promise.all([getCatalog(), getCollections()])
  return {
    collection: collections.find((c) => c.slug === slug.value) ?? null,
    products: products.filter((p) => isKnownProduct(p.slug) && p.collections.includes(slug.value)),
  }
})
void data.reload()
</script>

<template>
  <div class="stack">
    <PageState :loading="data.loading.value" :error="data.error.value" :empty="!!data.data.value && !data.data.value.collection" empty-title="Kolekce neexistuje" @retry="data.reload">
      <template v-if="data.data.value?.collection">
        <PageHeader :title="data.data.value.collection.name" back="/obchod" back-label="Obchod">
          <p class="muted text-body-sm">{{ data.data.value.collection.description }}</p>
        </PageHeader>
        <p v-if="!data.data.value.products.length" class="muted text-body-sm">Kolekce je zatím prázdná.</p>
        <ul v-else class="list-reset shop-grid">
          <li v-for="p in data.data.value.products" :key="p.slug">
            <ShopProductCard
              :product="p.slug as never"
              :color="asColor(defaultColor(p)?.code)"
              :description="p.description ?? ''"
              :price="p.price_czk"
              @open="router.push(`/obchod/produkt/${p.slug}`)"
            />
          </li>
        </ul>
      </template>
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
