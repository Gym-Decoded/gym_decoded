<script setup lang="ts">
import { computed, ref } from 'vue'
import { iconUrl } from '../base/icons'

const props = defineProps<{ src?: string | null; alt?: string; size: number }>()
const placeholder = iconUrl('burger-inactive')
const failed = ref<string | null>(null)
const photo = computed(() => {
  const src = props.src
  if (!src || src === failed.value) return null
  const catalogPhoto = /^https:\/\/(?:images\.openfoodfacts\.org\/|(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/)/.test(src)
  const recipePhoto = src.length <= 54639 && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)
  return catalogPhoto || recipePhoto ? src : null
})
</script>

<template>
  <img
    class="food-image"
    :class="{ 'food-image--placeholder': !photo }"
    :src="photo ?? placeholder"
    :alt="photo ? alt ?? '' : ''"
    :width="size"
    :height="size"
    draggable="false"
    loading="lazy"
    decoding="async"
    referrerpolicy="no-referrer"
    @error="photo && (failed = photo)"
  />
</template>

<style scoped>
.food-image {
  display: block;
  box-sizing: border-box;
  flex: none;
  max-width: 100%;
  border-radius: var(--radius-lg);
  background: var(--color-on-primary);
  object-fit: cover;
}

.food-image--placeholder {
  background: var(--color-neutral-200);
  object-fit: scale-down;
}

/* The placeholder burger is a black SVG; invert it (and a light backdrop) into a dark one. */
:root[data-theme='dark'] .food-image--placeholder {
  background: #d3d8e2;
  filter: invert(1) hue-rotate(180deg);
}
</style>
