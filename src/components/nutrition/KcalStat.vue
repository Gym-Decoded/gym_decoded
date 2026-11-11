<script setup lang="ts">
withDefaults(
  defineProps<{
    value?: number | string
    label?: string
    /** `md` is the large centred value inside the kcal ring. */
    size?: 'sm' | 'md'
  }>(),
  { value: 1128, label: 'Zbývá', size: 'sm' },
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
}

.kcal-stat__label {
  color: var(--color-neutral-muted);
}
</style>
