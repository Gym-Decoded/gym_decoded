<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
    /** Collection URL; without it the link renders as a button that only emits `click`. */
    href?: string
  }>(),
  { label: 'Trička', href: undefined },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    :href="href"
    :type="href ? undefined : 'button'"
    class="shop-collection-link text-body-sm-semibold"
    @click="$emit('click', $event)"
  >
    {{ label }}
  </component>
</template>

<style scoped>
.shop-collection-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  padding: 0 var(--space-md);
  border: 0;
  background: var(--color-neutral-200);
  color: var(--color-black-800);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}

.shop-collection-link:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}
</style>
