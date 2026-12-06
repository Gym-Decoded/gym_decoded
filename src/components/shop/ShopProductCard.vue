<script setup lang="ts">
import ShopProductIllustration from './ShopProductIllustration.vue'
import { czk } from '../../lib/format'

withDefaults(
  defineProps<{
    name: string
    /** Catalogue image path of the shown colour. */
    image: string | null
    /** Cut and colour line, e.g. "Oversize · černá". */
    description?: string
    /** Price in whole crowns. */
    price: number
  }>(),
  { description: '' },
)

defineEmits<{ open: [] }>()
</script>

<template>
  <button type="button" class="shop-product-card" @click="$emit('open')">
    <ShopProductIllustration class="shop-product-card__illustration" :image="image" />
    <span class="shop-product-card__info">
      <span class="shop-product-card__name text-body-sm-semibold">{{ name }}</span>
      <span class="shop-product-card__description text-body-xs">{{ description }}</span>
      <span class="shop-product-card__price text-body-sm-semibold">{{ czk(price) }}</span>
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
