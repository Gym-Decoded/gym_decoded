<script setup lang="ts">
import CommunitySampleQrCode from './CommunitySampleQrCode.vue'

withDefaults(
  defineProps<{
    title?: string
    name?: string
    handle?: string
    hint?: string
    /** URL of the generated invite QR code; falls back to the sample graphic. */
    qrSrc?: string
  }>(),
  {
    title: 'Můj QR kód',
    name: 'Tomáš',
    handle: '@tomas',
    hint: 'Druhý člověk kód načte a pošle ti žádost.',
    qrSrc: undefined,
  },
)
</script>

<template>
  <section class="community-qr-invite" :aria-label="title">
    <h3 class="community-qr-invite__title text-body-lg-semibold">{{ title }}</h3>
    <p class="community-qr-invite__account text-body-sm">{{ name }} · {{ handle }}</p>
    <img
      v-if="qrSrc"
      class="community-qr-invite__code"
      :src="qrSrc"
      :alt="`QR kód pro přidání: ${handle}`"
      width="184"
      height="184"
    />
    <CommunitySampleQrCode v-else :label="`QR kód pro přidání: ${handle}`" />
    <p class="community-qr-invite__hint text-body-xs">{{ hint }}</p>
  </section>
</template>

<style scoped>
.community-qr-invite {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: var(--space-lg);
  border-radius: var(--radius-lg);
  background: var(--color-white);
  text-align: center;
}

.community-qr-invite__title {
  color: var(--color-primary-900);
}

.community-qr-invite__account {
  color: var(--color-neutral-900);
}

.community-qr-invite__code {
  display: block;
  flex-shrink: 0;
}

.community-qr-invite__hint {
  color: var(--color-neutral-muted);
}
</style>
