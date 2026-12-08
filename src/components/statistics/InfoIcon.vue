<script setup lang="ts">
import infoRingUrl from '../../assets/statistics/info-ring.svg'

withDefaults(
  defineProps<{
    /** Accessible label. When omitted the icon is decorative. */
    label?: string
  }>(),
  { label: undefined },
)
</script>

<template>
  <span
    class="info-icon"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  >
    <img class="info-icon__ring theme-icon" :src="infoRingUrl" width="18" height="18" alt="" />
    <span class="info-icon__glyph text-body-xs-semibold">i</span>
  </span>
</template>

<style scoped>
.info-icon {
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  width: 20px;
  height: 20px;
}

.info-icon__ring,
.info-icon__glyph {
  grid-area: 1 / 1;
}

.info-icon__ring {
  display: block;
}

.info-icon__glyph {
  color: var(--color-primary-800);
}
</style>
