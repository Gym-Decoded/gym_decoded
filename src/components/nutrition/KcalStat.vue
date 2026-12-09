<script setup lang="ts">
withDefaults(
  defineProps<{
    value: number | string
    label?: string
    /** `md` is the large centred value inside the kcal ring. */
    size?: 'sm' | 'md'
  }>(),
  { label: 'Zbývá', size: 'sm' },
)
</script>

<template>
  <div class="kcal-stat" :class="`kcal-stat--${size}`">
    <p class="kcal-stat__value" :class="size === 'md' ? 'text-heading-md-d' : 'text-heading-sm-d'">{{ value }}</p>
    <p class="kcal-stat__label text-body-xs">{{ label }}</p>
  </div>
</template>

<style scoped>
.kcal-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  white-space: nowrap;
}

.kcal-stat__value {
  color: var(--color-black-900);
  font-weight: var(--font-weight-bold);
}

.kcal-stat--md .kcal-stat__value {
  font-size: 30px;
  letter-spacing: -0.01em;
}

.kcal-stat__label {
  color: var(--color-neutral-strong);
}
</style>
