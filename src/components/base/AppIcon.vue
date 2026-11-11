<script setup lang="ts">
import { computed } from 'vue'
import { ICON_SIZES, iconUrl, type IconName } from './icons'

const props = withDefaults(
  defineProps<{
    name: IconName
    /** Accessible label. When omitted the icon is treated as decorative. */
    label?: string
    /** Optional rendered width in px; height scales proportionally. */
    width?: number
  }>(),
  { label: undefined, width: undefined },
)

const style = computed(() => {
  const [w, h] = ICON_SIZES[props.name]
  const width = props.width ?? w
  const height = (width / w) * h
  const mask = `url("${iconUrl(props.name)}") center / 100% 100% no-repeat`
  return {
    width: `${width}px`,
    height: `${height}px`,
    mask,
    WebkitMask: mask,
  }
})
</script>

<template>
  <span
    class="app-icon"
    :data-icon="name"
    :style="style"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  />
</template>

<style scoped>
/* Icons are monochrome masks so they inherit `color` from their context. */
.app-icon {
  display: inline-block;
  flex-shrink: 0;
  background-color: currentColor;
}
</style>
