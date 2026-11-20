<script setup lang="ts">
import BrandSymbol from '../components/brand/BrandSymbol.vue'
import AppButton from '../components/app/AppButton.vue'
import { useSession } from '../lib/session'

const { session } = useSession()
</script>

<template>
  <main id="main" class="auth-page">
    <BrandSymbol :size="48" label="Gym Decoded" />
    <div class="auth-page__card">
      <h1 class="text-heading-sm-m">Stránka nenalezena</h1>
      <p class="text-body-md">Tahle adresa neexistuje nebo byla přesunuta.</p>
      <AppButton block :to="session ? '/denik' : '/prihlaseni'">{{ session ? 'Zpět do deníku' : 'Přejít na přihlášení' }}</AppButton>
    </div>
  </main>
</template>
