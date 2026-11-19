<script setup lang="ts">
import { computed } from 'vue'
import { formatPrice } from './shop'

const props = withDefaults(
  defineProps<{
    title?: string
    /** Goods subtotal in whole crowns. */
    items?: number
    /** Shipping in whole crowns; 0 is shown as "Zdarma". */
    shipping?: number
  }>(),
  { title: 'Souhrn objednávky', items: 649, shipping: 79 },
)

const total = computed(() => props.items + props.shipping)
</script>

<template>
  <section class="shop-price-summary" :aria-label="title">
    <h2 class="shop-price-summary__title text-body-lg-semibold">{{ title }}</h2>
    <dl class="shop-price-summary__lines">
      <div class="shop-price-summary__row">
        <dt class="shop-price-summary__label text-body-sm">Zboží</dt>
        <dd class="shop-price-summary__value text-body-sm-semibold">{{ formatPrice(items) }}</dd>
      </div>
      <div class="shop-price-summary__row">
        <dt class="shop-price-summary__label text-body-sm">Doprava</dt>
        <dd class="shop-price-summary__value text-body-sm-semibold">
          {{ shipping === 0 ? 'Zdarma' : formatPrice(shipping) }}
        </dd>
      </div>
      <div class="shop-price-summary__row shop-price-summary__row--total">
        <dt class="text-body-lg-semibold">Celkem</dt>
        <dd class="shop-price-summary__value text-body-lg-semibold">{{ formatPrice(total) }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.shop-price-summary {
  width: 100%;
  padding: 12px var(--space-lg) 19.4px;
  background: var(--color-neutral-100);
  color: var(--color-black-800);
}

.shop-price-summary__title {
  margin-bottom: 11.4px;
}

.shop-price-summary__lines {
  display: flex;
  flex-direction: column;
  gap: 7.2px;
  margin: 0;
}

.shop-price-summary__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-lg);
}

.shop-price-summary__row--total {
  margin-top: 6px;
  padding-top: 9px;
  border-top: 1px solid var(--color-neutral-300);
}

.shop-price-summary__label {
  color: var(--color-neutral-900);
}

.shop-price-summary__value {
  margin: 0;
  white-space: nowrap;
}
</style>
