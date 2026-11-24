<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  src?: string | null
  name?: string
  initials?: string
  size?: number
}>(), { size: 40 })

const fallback = computed(() => {
  if (props.initials) return props.initials
  const words = props.name?.trim().split(/\s+/).slice(0, 2) ?? []
  return words.map(([initial]) => initial).join('').toUpperCase() || '?'
})
const failed = ref(false)
watch(() => props.src, () => {
  failed.value = false
})
</script>

<template>
  <span class="user-avatar text-body-sm-semibold" :style="{ '--avatar-size': `${size}px` }" aria-hidden="true">
    <img
      v-if="src && !failed"
      :key="src"
      :src="src"
      :width="size"
      :height="size"
      alt=""
      decoding="async"
      referrerpolicy="no-referrer"
      @error="failed = true"
    />
    <template v-else>{{ fallback }}</template>
  </span>
</template>

<style scoped>
.user-avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: var(--avatar-size);
  height: var(--avatar-size);
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--color-primary-100);
  color: var(--color-primary-900);
}

.user-avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
