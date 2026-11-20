<script setup lang="ts">
defineProps<{ name: string; portion: string; kcal: number }>()
</script>

<template>
  <header class="composition-header">
    <div class="composition-header__description">
      <h3 class="text-heading-xs-m">{{ name }}</h3>
      <p class="text-body-xs">{{ portion }}</p>
    </div>
    <div class="composition-header__energy">
      <span class="text-heading-xs-m">{{ kcal }}</span>
      <span class="text-body-xs">kcal</span>
    </div>
  </header>
</template>

<style scoped>
.composition-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  color: var(--color-black-800);
}

.composition-header__description,
.composition-header__energy {
  display: flex;
  flex-direction: column;
}

.composition-header__description {
  gap: var(--space-sm);
  min-width: 0;
  overflow-wrap: anywhere;
}

.composition-header__energy {
  align-items: end;
  flex-shrink: 0;
}

.composition-header .text-body-xs {
  color: var(--color-neutral-strong);
}
</style>
