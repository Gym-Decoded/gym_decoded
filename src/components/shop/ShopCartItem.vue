<script setup lang="ts">
import { computed } from 'vue'
import ShopProductIllustration from './ShopProductIllustration.vue'
import {
  SHOP_COLORS,
  SHOP_PRODUCTS,
  formatPrice,
  shopProductVariant,
  type ShopColorId,
  type ShopProductId,
  type ShopSize,
} from './shop'

const props = withDefaults(
  defineProps<{
    product?: ShopProductId
    color?: ShopColorId
    size?: ShopSize
    quantity?: number
    /** Line price in whole crowns. */
    price?: number
  }>(),
  { product: 'tricko-core', color: undefined, size: 'M', quantity: 1, price: 649 },
)

defineEmits<{ remove: [] }>()

const name = computed(() => SHOP_PRODUCTS[props.product].name)
const colorLabel = computed(() => SHOP_COLORS[shopProductVariant(props.product, props.color).color].label)
</script>

<template>
  <article class="shop-cart-item" :aria-label="name">
    <ShopProductIllustration class="shop-cart-item__illustration" :product="product" :color="color" :size="76" decorative />
    <div class="shop-cart-item__info">
      <p class="shop-cart-item__name text-body-sm-semibold">{{ name }}</p>
      <p class="shop-cart-item__detail text-body-xs">{{ colorLabel }} · {{ quantity }} ks</p>
      <p class="shop-cart-item__detail shop-cart-item__size text-body-xs">Velikost {{ size }}</p>
    </div>
    <div class="shop-cart-item__side">
      <p class="shop-cart-item__price text-body-sm-semibold">{{ formatPrice(price) }}</p>
      <button
        type="button"
        class="shop-cart-item__remove text-body-sm-semibold"
        :aria-label="`Odebrat ${name}`"
        @click="$emit('remove')"
      >
        Odebrat
      </button>
    </div>
  </article>
</template>

<style scoped>
.shop-cart-item {
  display: flex;
  gap: var(--space-lg);
  width: 100%;
  min-height: 128px;
  padding: var(--space-lg);
  background: var(--color-neutral-100);
}

.shop-cart-item__info {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
}

.shop-cart-item__name {
  margin-bottom: 9px;
  color: var(--color-black-800);
}

.shop-cart-item__detail {
  color: var(--color-neutral-900);
}

.shop-cart-item__size {
  margin-top: 7px;
}

.shop-cart-item__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  flex-shrink: 0;
}

.shop-cart-item__price {
  color: var(--color-black-800);
  white-space: nowrap;
}

.shop-cart-item__remove {
  height: 44px;
  min-width: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-black-800);
  text-align: right;
  cursor: pointer;
}

.shop-cart-item__remove:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
