<script setup lang="ts">
import { SHOP_SIZES, type ShopSize } from './shop'

withDefaults(
  defineProps<{
    /** Accessible name of the group – the picker has no visible label of its own. */
    label?: string
    sizes?: readonly ShopSize[]
  }>(),
  { label: 'Velikost', sizes: () => SHOP_SIZES },
)

const model = defineModel<ShopSize | null>({ default: 'S' })
</script>

<template>
  <div class="shop-size-picker" role="group" :aria-label="label">
    <button
      v-for="size in sizes"
      :key="size"
      type="button"
      class="shop-size-picker__size text-body-sm-semibold"
      :class="{ 'shop-size-picker__size--selected': model === size }"
      :aria-pressed="model === size"
      @click="model = size"
    >
      {{ size }}
    </button>
  </div>
</template>

<style scoped>
.shop-size-picker {
  display: flex;
  justify-content: space-between;
  gap: var(--space-md);
  width: 100%;
}

.shop-size-picker__size {
  display: flex;
  flex: 0 1 82px;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0;
  border: 0;
  background: var(--color-neutral-200);
  color: var(--color-black-800);
  white-space: nowrap;
  cursor: pointer;
}

.shop-size-picker__size:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.shop-size-picker__size--selected {
  background: var(--color-black-800);
  color: var(--color-white);
}
</style>
