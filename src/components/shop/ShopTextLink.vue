<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
    /** Link URL; without it the link renders as a button that only emits `click`. */
    href?: string
    touchTarget?: boolean
  }>(),
  { label: 'Otevřít', href: undefined },
)

defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <div class="shop-text-link" :class="{ 'shop-text-link--touch-target': touchTarget }">
    <component
      :is="href ? 'a' : 'button'"
      :href="href"
      :type="href ? undefined : 'button'"
      class="shop-text-link__link text-body-sm-semibold"
      @click="$emit('click', $event)"
    >
      {{ label }}
    </component>
  </div>
</template>

<style scoped>
.shop-text-link {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 40px;
}

.shop-text-link__link {
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary-700);
  text-align: left;
  text-decoration: underline;
  text-underline-position: from-font;
  cursor: pointer;
}

.shop-text-link__link:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.shop-text-link--touch-target,
.shop-text-link--touch-target .shop-text-link__link {
  min-height: 44px;
}
</style>
