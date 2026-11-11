<script setup lang="ts">
import { computed } from 'vue'
import BrandSymbol from './BrandSymbol.vue'
import BrandWordmark from './BrandWordmark.vue'
import { BRAND_NAME, STACKED_METRICS, type BrandColor, type StackedSize } from './brand'

const props = withDefaults(
  defineProps<{
    /** Component height in px. */
    size?: StackedSize
    color?: BrandColor
    label?: string
  }>(),
  { size: 96, color: 'brand', label: BRAND_NAME },
)

const metrics = computed(() => STACKED_METRICS[props.size])
</script>

<template>
  <span
    class="brand-stacked"
    role="img"
    :aria-label="label"
    :data-color="color"
    :style="{ height: `${size}px`, gap: `${metrics.gap}px` }"
  >
    <BrandSymbol :size="metrics.symbol" :color="color" label="" />
    <BrandWordmark :color="color" :font-size="metrics.fontSize" :line-height="metrics.lineHeight" stacked />
  </span>
</template>

<style scoped>
.brand-stacked {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
</style>
