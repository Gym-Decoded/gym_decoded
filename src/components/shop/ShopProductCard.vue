<script setup lang="ts">
import { computed } from 'vue'
import ShopProductIllustration from './ShopProductIllustration.vue'
import { SHOP_PRODUCTS, formatPrice, type ShopColorId, type ShopProductId } from './shop'

const props = withDefaults(
  defineProps<{
    product?: ShopProductId
    color?: ShopColorId
    /** Cut and colour line, e.g. "Oversize · černá". */
    description?: string
    /** Price in whole crowns. */
    price?: number
  }>(),
  { product: 'tricko-core', color: undefined, description: 'Oversize · černá', price: 649 },
)

defineEmits<{ open: [] }>()

const name = computed(() => SHOP_PRODUCTS[props.product].name)
</script>

<template>
  <button type="button" class="shop-product-card" @click="$emit('open')">
    <ShopProductIllustration class="shop-product-card__illustration" :product="product" :color="color" decorative />
    <span class="shop-product-card__info">
      <span class="shop-product-card__name text-body-sm-semibold">{{ name }}</span>
      <span class="shop-product-card__description text-body-xs">{{ description }}</span>
      <span class="shop-product-card__price text-body-sm-semibold">{{ formatPrice(price) }}</span>
    </span>
  </button>
</template>

<style scoped>
.shop-product-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  padding: 0 0 var(--space-lg);
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.shop-product-card:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.shop-product-card__illustration {
  width: 100%;
  height: auto;
}

.shop-product-card__info {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  min-width: 0;
}

.shop-product-card__name,
.shop-product-card__description,
.shop-product-card__price {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.shop-product-card__name,
.shop-product-card__price {
  color: var(--color-black-800);
}

.shop-product-card__description {
  color: var(--color-neutral-900);
}
</style>
