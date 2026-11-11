<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    /** Stage width in px (the Figma frame width). Omit to size to content. */
    width?: number
    /** Fixed stage height in px, for components that fill their parent (e.g. the sidebar). */
    height?: number
    /** Stage background. `surface` mimics the app canvas behind cards; `dark` is for inverse artwork. */
    background?: 'white' | 'surface' | 'dark' | 'transparent'
  }>(),
  { width: undefined, height: undefined, background: 'surface' },
)
</script>

<template>
  <figure class="showcase-variant">
    <figcaption class="showcase-variant__label text-body-xs-semibold">{{ label }}</figcaption>
    <div
      class="showcase-variant__stage"
      :class="`showcase-variant__stage--${background}`"
      :style="{ width: width ? `${width}px` : undefined, height: height ? `${height}px` : undefined }"
    >
      <slot />
    </div>
  </figure>
</template>

<style scoped>
.showcase-variant {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: var(--space-md);
  max-width: 100%;
  margin: 0;
}

.showcase-variant__label {
  color: var(--color-neutral-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.showcase-variant__stage {
  box-sizing: content-box;
  max-width: calc(100% - 24px);
  padding: 12px;
  border-radius: var(--radius-lg);
}

.showcase-variant__stage--surface {
  background: var(--color-neutral-200);
}

.showcase-variant__stage--white {
  background: var(--color-white);
  box-shadow: inset 0 0 0 1px var(--color-neutral-200);
}

.showcase-variant__stage--dark {
  background: var(--brand-ink);
}

.showcase-variant__stage--transparent {
  max-width: 100%;
  padding: 0;
}
</style>
