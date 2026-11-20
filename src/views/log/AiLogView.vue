<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '../../components/app/PageHeader.vue'
import AppButton from '../../components/app/AppButton.vue'

const route = useRoute()
const mode = computed(() => (route.query.rezim === 'foto' ? 'foto' : 'hlas'))
const day = computed(() => (typeof route.query.den === 'string' ? route.query.den : ''))
const meal = computed(() => (typeof route.query.cast === 'string' ? route.query.cast : 'snack'))
</script>

<template>
  <div class="stack">
    <PageHeader :title="mode === 'foto' ? 'Odhad z fotografie' : 'Hlasový zápis'" back="/zapis" back-label="Zápis" />
    <section class="card" role="status">
      <p class="text-body-md-semibold">Tato funkce zatím není spuštěná</p>
      <p class="text-body-sm">
        {{ mode === 'foto' ? 'Odhad jídla a maker z fotografie' : 'Hlasový zápis jídla' }} bude dostupný po zhlédnutí odměňované reklamy,
        až bude ověřené serverové odemykání a nastavené rozpočty. Nic se nenahrává ani neodesílá.
      </p>
      <p class="text-body-sm">Ruční zápis je vždy zdarma:</p>
      <div class="form-actions">
        <AppButton :to="`/zapis/jidlo?den=${day}&cast=${meal}`">Zapsat ručně</AppButton>
        <AppButton variant="secondary" :to="`/zapis/kod?den=${day}&cast=${meal}`">Naskenovat čárový kód</AppButton>
      </div>
    </section>
  </div>
</template>
