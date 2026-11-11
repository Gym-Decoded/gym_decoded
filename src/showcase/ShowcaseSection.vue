<script setup lang="ts">
defineProps<{
  id: string
  title: string
  description?: string
}>()
</script>

<template>
  <section :id="id" class="showcase-section" :aria-labelledby="`${id}-title`">
    <header class="showcase-section__header">
      <h2 :id="`${id}-title`" class="showcase-section__title text-heading-sm-m">{{ title }}</h2>
      <p v-if="description" class="showcase-section__description text-body-sm">{{ description }}</p>
    </header>
    <div class="showcase-section__items">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.showcase-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  scroll-margin-top: 24px;
}

.showcase-section__header {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.showcase-section__title {
  color: var(--color-primary-900);
}

.showcase-section__description {
  color: var(--color-neutral-900);
}

.showcase-section__items {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}
</style>
