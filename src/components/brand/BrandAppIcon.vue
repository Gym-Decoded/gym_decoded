<script setup lang="ts">
import BrandSymbol from './BrandSymbol.vue'
import { BRAND_NAME, type AppIconSize, type BrandColor } from './brand'

withDefaults(
  defineProps<{
    /** Edge length in px. */
    size?: AppIconSize
    color?: BrandColor
    label?: string
  }>(),
  { size: 128, color: 'brand', label: BRAND_NAME },
)
</script>

<template>
  <span
    class="brand-app-icon"
    :class="`brand-app-icon--${color}`"
    role="img"
    :aria-label="label"
    :data-color="color"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <!-- Figma insets the symbol by 14 % on every side (symbol = 72 % of the icon). -->
    <BrandSymbol :size="size * 0.72" :color="color" label="" />
  </span>
</template>

<style scoped>
.brand-app-icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
}

.brand-app-icon--brand {
  background: var(--brand-blue);
}

.brand-app-icon--inverse {
  background: var(--brand-white);
}

.brand-app-icon--mono {
  background: var(--brand-ink);
}
</style>
