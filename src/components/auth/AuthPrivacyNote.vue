<template>
  <div class="auth-privacy">
    <p class="auth-privacy__text text-body-sm">Při registraci zpracujeme údaje potřebné k vytvoření účtu.</p>
    <RouterLink to="/o-aplikaci#soukromi" class="auth-privacy__link text-body-sm-semibold">Ochrana soukromí</RouterLink>
  </div>
</template>

<style scoped>
.auth-privacy {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  width: 100%;
  text-align: center;
}

.auth-privacy__text {
  margin: 0;
  color: var(--color-neutral-900);
}

.auth-privacy__link {
  color: var(--color-primary-700);
  text-decoration: underline;
  text-underline-position: from-font;
}
</style>
