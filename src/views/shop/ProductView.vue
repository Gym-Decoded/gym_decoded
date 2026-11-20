<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ShopProductIllustration from '../../components/shop/ShopProductIllustration.vue'
import ShopColorChoice from '../../components/shop/ShopColorChoice.vue'
import ShopSizePicker from '../../components/shop/ShopSizePicker.vue'
import type { ShopColorId, ShopSize } from '../../components/shop/shop'
import PageHeader from '../../components/app/PageHeader.vue'
import PageState from '../../components/app/PageState.vue'
import AppButton from '../../components/app/AppButton.vue'
import { useLoader } from '../../lib/mutation'
import { errorMessage } from '../../lib/errors'
import { czk } from '../../lib/format'
import { asColor, defaultColor, isKnownProduct } from '../../lib/shop'
import { addToCart, getCatalog } from '../../lib/api/shop'

const route = useRoute()
const router = useRouter()
const slug = computed(() => String(route.params.slug))

const catalog = useLoader(getCatalog)
void catalog.reload()
const product = computed(() => catalog.data.value?.find((p) => p.slug === slug.value && isKnownProduct(p.slug)) ?? null)

const color = ref<ShopColorId | null>(asColor(typeof route.query.barva === 'string' ? route.query.barva : null) ?? null)
const size = ref<ShopSize | null>(typeof route.query.velikost === 'string' ? (route.query.velikost as ShopSize) : null)

watch(product, (p) => {
  if (!p) return
  if (!color.value || !p.colors.some((c) => c.code === color.value)) color.value = asColor(defaultColor(p)?.code) ?? null
})
// Selection is kept in the URL so a reload or shared link restores it.
watch([color, size], () => void router.replace({ query: { barva: color.value ?? undefined, velikost: size.value ?? undefined } }))

const colorOption = computed(() => product.value?.colors.find((c) => c.code === color.value) ?? null)
const sizes = computed(() => (colorOption.value?.variants ?? []).map((v) => v.size as ShopSize))
const hasSizes = computed(() => sizes.value.length > 1)
const variant = computed(() => {
  const variants = colorOption.value?.variants ?? []
  if (!hasSizes.value) return variants[0] ?? null
  return variants.find((v) => v.size === size.value) ?? null
})

const busy = ref(false)
const error = ref<string | null>(null)
const added = ref(false)

async function add() {
  error.value = null
  added.value = false
  if (!variant.value) {
    error.value = hasSizes.value ? 'Vyber velikost.' : 'Vyber barvu.'
    return
  }
  if (!variant.value.available) {
    error.value = 'Tato varianta teď není dostupná.'
    return
  }
  busy.value = true
  try {
    await addToCart(variant.value.id)
    added.value = true
  } catch (e) {
    error.value = errorMessage(e, 'Zboží se nepodařilo přidat do košíku.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stack">
    <PageState :loading="catalog.loading.value" :error="catalog.error.value" :empty="!!catalog.data.value && !product" empty-title="Produkt nebyl nalezen" @retry="catalog.reload">
      <template v-if="product">
        <PageHeader :title="product.name" back="/obchod" back-label="Obchod" />
        <div class="grid-2">
          <div class="card product-image">
            <ShopProductIllustration :product="product.slug as never" :color="color ?? undefined" :size="280" />
          </div>
          <section class="card">
            <p class="text-heading-xs-m">{{ czk(variant?.price_czk ?? product.price_czk) }}</p>
            <p class="text-body-sm">{{ product.description }}</p>
            <fieldset class="stack-sm plain">
              <legend class="text-body-sm-semibold">Barva: {{ colorOption?.label }}</legend>
              <div class="row">
                <ShopColorChoice v-for="c in product.colors" :key="c.code" v-model="color" :color="asColor(c.code)" />
              </div>
            </fieldset>
            <ShopSizePicker v-if="hasSizes" v-model="size" label="Velikost" :sizes="sizes" />
            <p v-if="variant && !variant.available" class="danger-text text-body-sm">Vybraná varianta není skladem.</p>
            <AppButton :busy="busy" @click="add">Přidat do košíku</AppButton>
            <p v-if="added" class="success-text text-body-sm" role="status">
              Přidáno do košíku. <RouterLink to="/obchod/kosik">Zobrazit košík</RouterLink>
            </p>
            <p v-if="error" class="danger-text text-body-sm" role="alert">{{ error }}</p>
            <dl class="text-body-xs muted">
              <template v-if="product.material_composition"><dt>Materiál</dt><dd>{{ product.material_composition }}</dd></template>
              <template v-if="product.care_instructions"><dt>Péče</dt><dd>{{ product.care_instructions }}</dd></template>
              <template v-if="product.manufacturer"><dt>Výrobce</dt><dd>{{ product.manufacturer }}</dd></template>
            </dl>
          </section>
        </div>
      </template>
    </PageState>
  </div>
</template>

<style scoped>
.product-image {
  align-items: center;
  justify-content: center;
}

.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
