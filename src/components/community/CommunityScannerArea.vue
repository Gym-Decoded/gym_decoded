<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Skener QR kódu' })
</script>

<template>
  <section class="community-scanner-area" :aria-label="label">
    <!-- Camera feed (e.g. a <video>) rendered under the scan guide. -->
    <div v-if="$slots.default" class="community-scanner-area__feed">
      <slot />
    </div>
    <AppIcon class="community-scanner-area__guide" name="scan-guide" />
  </section>
</template>

<style scoped>
.community-scanner-area {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 310px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--color-primary-900);
}

.community-scanner-area__feed {
  position: absolute;
  inset: 0;
}

.community-scanner-area__feed > :deep(*) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.community-scanner-area__guide {
  position: relative;
  /* Scan guide stroke from the Figma icon; no matching color variable. */
  color: #7db5ff;
}
</style>
