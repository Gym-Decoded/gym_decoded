<script setup lang="ts">
import { computed, ref } from 'vue'
import { iconUrl } from '../base/icons'

const props = defineProps<{ src?: string | null; alt?: string; size: number }>()
const placeholder = iconUrl('burger-inactive')
const failed = ref<string | null>(null)
const photo = computed(() =>
  props.src?.match(/^https:\/\/(?:images\.openfoodfacts\.org\/|(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/)/)
    && props.src !== failed.value ? props.src : null,
)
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
  background: var(--color-white);
  object-fit: cover;
}

.food-image--placeholder {
  background: var(--color-neutral-200);
  object-fit: scale-down;
}
</style>
