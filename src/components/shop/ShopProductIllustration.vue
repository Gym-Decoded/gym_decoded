<script setup lang="ts">
import { computed } from 'vue'
import { shopImageUrl } from './shop'

const props = withDefaults(
  defineProps<{
    /** Catalogue image path (`image_path` of the chosen colour). */
    image: string | null
    /** Empty when the product name is already shown next to the image. */
    alt?: string
    /** Edge length in px (Figma: 172; cart thumbnail: 76). */
    size?: number
  }>(),
  { alt: '', size: 172 },
)

const url = computed(() => shopImageUrl(props.image))
</script>

<template>
  <img v-if="url" class="shop-product-illustration" :src="url" :alt="alt" :width="size" :height="size" :data-image="image" />
  <span
    v-else
    class="shop-product-illustration shop-product-illustration--missing"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :role="alt ? 'img' : undefined"
    :aria-label="alt || undefined"
    :aria-hidden="alt ? undefined : 'true'"
  />
</template>

<style scoped>
.shop-product-illustration {
  display: block;
  flex-shrink: 0;
  aspect-ratio: 1;
  object-fit: contain;
}

.shop-product-illustration--missing {
  background: var(--color-neutral-100);
}
</style>
