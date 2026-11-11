<script setup lang="ts">
import { computed } from 'vue'
import BrandSymbol from './BrandSymbol.vue'
import BrandWordmark from './BrandWordmark.vue'
import { BRAND_NAME, HORIZONTAL_METRICS, type BrandColor, type HorizontalSize } from './brand'

const props = withDefaults(
  defineProps<{
    /** Component height in px. */
    size?: HorizontalSize
    color?: BrandColor
    label?: string
  }>(),
  { size: 64, color: 'brand', label: BRAND_NAME },
)

const metrics = computed(() => HORIZONTAL_METRICS[props.size])
</script>

<template>
  <span
    class="brand-horizontal"
    role="img"
    :aria-label="label"
    :data-color="color"
    :style="{ height: `${size}px`, gap: `${metrics.gap}px` }"
  >
    <BrandSymbol :size="metrics.symbol" :color="color" label="" />
    <BrandWordmark :color="color" :font-size="metrics.fontSize" :line-height="metrics.lineHeight" />
  </span>
</template>

<style scoped>
.brand-horizontal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
