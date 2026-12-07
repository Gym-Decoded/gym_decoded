<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** The colour code this choice stands for; it is selected when it equals `v-model`. */
  code: string
  label: string
  /** CSS colour of the swatch. */
  swatch: string
}>()

const model = defineModel<string | null>({ default: null })

const selected = computed(() => model.value === props.code)
</script>

<template>
  <button
    type="button"
    class="shop-color-choice text-body-sm-semibold"
    :class="{ 'shop-color-choice--selected': selected }"
    :aria-pressed="selected"
    @click="model = code"
  >
    <span class="shop-color-choice__swatch" :style="{ background: swatch }" aria-hidden="true" />
    <span class="shop-color-choice__label">{{ label }}</span>
  </button>
</template>

<style scoped>
.shop-color-choice {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 0;
  background: var(--color-neutral-100);
  color: var(--color-black-800);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

/* The 2 px selection frame is drawn inside the box so the content does not move. */
.shop-color-choice--selected {
  box-shadow: inset 0 0 0 2px var(--color-black-800);
}

.shop-color-choice__swatch {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
}

.shop-color-choice__label {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
