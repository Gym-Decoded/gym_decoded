<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
    /** Target of "Zobrazit vše"; without it the action renders as a button that emits `showAll`. */
    href?: string
    actionLabel?: string
  }>(),
  { title: 'Trička', description: 'Volné střihy, pevná bavlna', href: undefined, actionLabel: 'Zobrazit vše' },
)

defineEmits<{ showAll: [event: MouseEvent] }>()
</script>

<template>
  <header class="shop-collection-header">
    <div class="shop-collection-header__text">
      <h2 class="shop-collection-header__title text-heading-sm-m">{{ title }}</h2>
      <p class="shop-collection-header__description text-body-sm">{{ description }}</p>
    </div>
    <component
      :is="href ? 'a' : 'button'"
      :href="href"
      :type="href ? undefined : 'button'"
      class="shop-collection-header__action text-body-sm-semibold"
      :aria-label="`${actionLabel}: ${title}`"
      @click="$emit('showAll', $event)"
    >
      {{ actionLabel }}
    </component>
  </header>
</template>

<style scoped>
.shop-collection-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-lg);
  width: 100%;
}

.shop-collection-header__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.shop-collection-header__title {
  color: var(--color-black-800);
}

.shop-collection-header__description {
  color: var(--color-neutral-900);
}

.shop-collection-header__action {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  height: 44px;
  min-width: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-black-800);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.shop-collection-header__action:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
