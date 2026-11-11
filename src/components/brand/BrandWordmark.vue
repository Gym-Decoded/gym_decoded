<script setup lang="ts">
import type { BrandColor } from './brand'

defineProps<{
  color: BrandColor
  fontSize: number
  lineHeight: number
  stacked?: boolean
}>()
</script>

<template>
  <span
    class="brand-wordmark"
    :class="[`brand-wordmark--${color}`, { 'brand-wordmark--stacked': stacked }]"
    :style="{ fontSize: `${fontSize}px`, lineHeight: `${lineHeight}px` }"
    ><span class="brand-wordmark__gym">GYM</span> <span class="brand-wordmark__decoded">DECODED</span></span
  >
</template>

<style scoped>
.brand-wordmark {
  display: inline-block;
  flex-shrink: 0;
  font-family: var(--font-family-base);
  font-weight: var(--font-weight-medium);
  letter-spacing: -0.015em;
  white-space: nowrap;
}

.brand-wordmark--stacked {
  text-align: center;
}

.brand-wordmark--stacked > span {
  display: block;
}

.brand-wordmark--brand .brand-wordmark__gym,
.brand-wordmark--mono {
  color: var(--brand-ink);
}

.brand-wordmark--brand .brand-wordmark__decoded {
  color: var(--brand-blue);
}

.brand-wordmark--inverse {
  color: var(--brand-white);
}
</style>
