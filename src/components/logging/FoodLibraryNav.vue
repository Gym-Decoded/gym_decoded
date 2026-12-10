<script setup lang="ts">
import { logRoute } from '../../lib/logging-route'
import type { MealType } from '../../lib/nutrition'

defineProps<{ day: string; meal: MealType | null; recipesActive: boolean }>()
</script>

<template>
  <nav class="library-nav" :class="{ 'library-nav--recipes': recipesActive }" aria-label="Moje jídla a recepty">
    <RouterLink class="text-body-sm-semibold" :to="logRoute('/zapis/moje-jidla', day, meal)">Moje jídla</RouterLink>
    <RouterLink class="text-body-sm-semibold" :to="logRoute('/zapis/recepty', day, meal)">Moje recepty</RouterLink>
  </nav>
</template>

<style scoped>
.library-nav {
  --switcher-gap: var(--space-sm);

  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--switcher-gap);
  padding: var(--switcher-gap);
  border: 1px solid var(--color-divider);
  border-radius: var(--radius-lg);
  background: var(--color-neutral-100);
}

.library-nav::before {
  position: absolute;
  z-index: -1;
  inset: var(--switcher-gap) auto var(--switcher-gap) var(--switcher-gap);
  width: calc((100% - 3 * var(--switcher-gap)) / 2);
  border-radius: var(--radius-md);
  background: var(--color-pill);
  transform: translateX(0);
  content: '';
}

.library-nav--recipes::before {
  transform: translateX(calc(100% + var(--switcher-gap)));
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
  color: var(--color-pill-text);
}

@media (prefers-reduced-motion: no-preference) {
  .library-nav::before {
    transition: transform 230ms cubic-bezier(0.2, 0.75, 0.3, 1);
  }

  .library-nav a {
    transition: color 150ms ease;
  }
}
</style>
