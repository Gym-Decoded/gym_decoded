<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    /** Variant line, e.g. "Černá · M · 1 ks". */
    detail?: string
    /** Formatted value shown on the right, e.g. "649 Kč". */
    value?: string
  }>(),
  { title: 'Tričko Core', detail: 'Černá · M · 1 ks', value: '649 Kč' },
)
</script>

<template>
  <div class="shop-order-row">
    <div class="shop-order-row__item">
      <p class="shop-order-row__title text-body-sm-semibold">{{ title }}</p>
      <p class="shop-order-row__detail text-body-xs">{{ detail }}</p>
    </div>
    <p class="shop-order-row__value text-body-sm-semibold">{{ value }}</p>
  </div>
</template>

<style scoped>
.shop-order-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  background: var(--color-neutral-100);
}

.shop-order-row__item {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  overflow: hidden;
}

.shop-order-row__title,
.shop-order-row__value {
  color: var(--color-black-900);
}

.shop-order-row__detail {
  color: var(--color-neutral-900);
}

.shop-order-row__value {
  flex-shrink: 0;
  white-space: nowrap;
}
</style>
