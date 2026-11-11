<script setup lang="ts">
import { BRAND_NAME, SYMBOL_URLS, type BrandColor } from './brand'

withDefaults(
  defineProps<{
    /** Edge length in px. Figma sizes: 16, 20, 24, 32, 40, 48, 64, 96, 128. */
    size?: number
    color?: BrandColor
    /** Accessible name; pass an empty string when the symbol is decorative. */
    label?: string
  }>(),
  { size: 64, color: 'brand', label: BRAND_NAME },
)
</script>

<template>
  <img
    class="brand-symbol"
    :src="SYMBOL_URLS[color]"
    :width="size"
    :height="size"
    :alt="label"
    :data-color="color"
    draggable="false"
  />
</template>

<style scoped>
.brand-symbol {
  display: block;
  flex-shrink: 0;
}
</style>
