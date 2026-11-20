<template>
  <nav class="auth-legal" aria-label="Právní dokumenty">
    <RouterLink to="/o-aplikaci#podminky" class="auth-legal__link text-body-xs">Podmínky používání</RouterLink>
    <RouterLink to="/o-aplikaci#soukromi" class="auth-legal__link text-body-xs">Ochrana soukromí</RouterLink>
  </nav>
</template>

<style scoped>
.auth-legal {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-md);
  min-height: 36px;
}

.auth-legal__link {
  display: flex;
  flex: 0 1 160.5px;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  color: var(--color-primary-main);
  text-decoration: underline;
  text-underline-position: from-font;
}
</style>
