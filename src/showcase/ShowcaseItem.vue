<script setup lang="ts">
defineProps<{
  name: string
  /** Figma node id, e.g. `33:412`. */
  node: string
  description?: string
}>()

const figmaUrl = (node: string) =>
  `https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=${node.replace(':', '-')}`
</script>

<template>
  <article class="showcase-item" :id="`component-${name}`">
    <header class="showcase-item__header">
      <h3 class="showcase-item__name text-body-lg-semibold">{{ name }}</h3>
      <a class="showcase-item__link text-body-xs-semibold" :href="figmaUrl(node)" target="_blank" rel="noopener">
        Figma {{ node }} ↗
      </a>
    </header>
    <p v-if="description" class="showcase-item__description text-body-sm">{{ description }}</p>
    <div class="showcase-item__variants">
      <slot />
    </div>
  </article>
</template>

<style scoped>
.showcase-item {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
  border-radius: 20px;
  background: var(--color-white);
  box-shadow: 0 1px 2px rgb(28 63 109 / 6%);
  scroll-margin-top: 24px;
}

.showcase-item__header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-sm) var(--space-lg);
}

.showcase-item__name {
  min-width: 0;
  color: var(--color-primary-900);
  overflow-wrap: anywhere;
}

.showcase-item__link {
  flex-shrink: 0;
  color: var(--color-primary-main);
  text-decoration: none;
}

.showcase-item__link:hover {
  text-decoration: underline;
}

.showcase-item__description {
  color: var(--color-neutral-900);
}

.showcase-item__variants {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 24px;
}
</style>
