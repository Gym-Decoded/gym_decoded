<script setup lang="ts">
import { computed } from 'vue'
import { SHOP_COLORS, SHOP_PRODUCTS, shopProductVariant, type ShopColorId, type ShopProductId } from './shop'

const props = withDefaults(
  defineProps<{
    product?: ShopProductId
    /** Colour variant; falls back to the product's default colour when it is not offered. */
    color?: ShopColorId
    /** Edge length in px (Figma: 172; cart thumbnail: 76). */
    size?: number
    /** Hides the image from assistive tech (empty alt) when the product name is already shown next to it. */
    decorative?: boolean
  }>(),
  { product: 'tricko-core', color: undefined, size: 172, decorative: false },
)

const variant = computed(() => shopProductVariant(props.product, props.color))
const alt = computed(() =>
  props.decorative ? '' : `${SHOP_PRODUCTS[props.product].name} – ${SHOP_COLORS[variant.value.color].label.toLowerCase()}`,
)
</script>

<template>
  <img
    class="shop-product-illustration"
    :src="variant.illustration"
    :alt="alt"
    :width="size"
    :height="size"
    :data-product="product"
    :data-color="variant.color"
  />
</template>

<style scoped>
.shop-product-illustration {
  display: block;
  flex-shrink: 0;
  aspect-ratio: 1;
  object-fit: contain;
}
</style>
