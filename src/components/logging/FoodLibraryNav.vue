<script setup lang="ts">
import { logRoute } from '../../lib/logging-route'
import type { MealType } from '../../lib/nutrition'

defineProps<{ day: string; meal: MealType | null }>()
</script>

<template>
  <nav class="library-nav" aria-label="Moje jídla a recepty">
    <RouterLink class="text-body-sm-semibold" :to="logRoute('/zapis/moje-jidla', day, meal)">Moje jídla</RouterLink>
    <RouterLink class="text-body-sm-semibold" :to="logRoute('/zapis/recepty', day, meal)">Moje recepty</RouterLink>
  </nav>
</template>

<style scoped>
.library-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-sm);
  padding: var(--space-sm);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.library-nav a {
  display: grid;
  min-height: 44px;
  place-items: center;
  padding: var(--space-md);
  border-radius: var(--radius-md);
  color: var(--color-neutral-strong);
  text-align: center;
  text-decoration: none;
}

.library-nav a:hover {
  color: var(--color-pill-text);
}

.library-nav a[aria-current='page'] {
  background: var(--color-pill);
  color: var(--color-pill-text);
}

@media (prefers-reduced-motion: no-preference) {
  .library-nav a {
    transition: color 150ms ease, background-color 150ms ease;
  }
}
</style>
