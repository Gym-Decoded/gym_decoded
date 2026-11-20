<script setup lang="ts">
import { supabaseConfigured } from './utils/supabase'
</script>

<template>
  <div v-if="!supabaseConfigured" class="config-error" role="alert">
    <p class="text-body-lg-semibold">Aplikace není nastavená</p>
    <p class="text-body-sm">Chybí VITE_SUPABASE_URL nebo VITE_SUPABASE_PUBLISHABLE_KEY.</p>
  </div>
  <RouterView v-else />
</template>

<style scoped>
.config-error {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-2xl);
}
</style>
