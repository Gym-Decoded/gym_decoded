<script setup lang="ts">
import sampleQrUrl from '../../assets/community/sample-qr-code.svg'

withDefaults(defineProps<{ label?: string }>(), { label: 'Ukázkový QR kód' })
</script>

<template>
  <img class="community-sample-qr-code" :src="sampleQrUrl" :alt="label" width="184" height="184" />
</template>

<style scoped>
.community-sample-qr-code {
  display: block;
  flex-shrink: 0;
}
</style>
