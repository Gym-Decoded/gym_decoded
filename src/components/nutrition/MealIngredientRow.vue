<script setup lang="ts">
import editChevronUrl from '../../assets/icons/ingredient-edit.svg'

defineProps<{ name: string; details: string; editable?: boolean }>()
defineEmits<{ edit: [] }>()
</script>

<template>
  <component
    :is="editable ? 'button' : 'div'"
    :type="editable ? 'button' : undefined"
    class="meal-ingredient-row"
    @click="editable && $emit('edit')"
  >
    <span class="meal-ingredient-row__name text-body-sm-semibold">{{ name }}</span>
    <span class="meal-ingredient-row__details text-body-xs">{{ details }}</span>
    <img v-if="editable" class="meal-ingredient-row__icon" :src="editChevronUrl" width="16" height="16" alt="" />
  </component>
</template>

<style scoped>
.meal-ingredient-row {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  min-height: 47px;
  padding: 0;
  border: 0;
  border-top: 1px solid var(--color-neutral-200);
  background: transparent;
  color: var(--color-black-800);
  text-align: left;
}

.meal-ingredient-row__name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.meal-ingredient-row__details {
  flex-shrink: 0;
  color: var(--color-neutral-strong);
}

.meal-ingredient-row__icon {
  flex-shrink: 0;
  transform: rotate(180deg);
}

button.meal-ingredient-row {
  cursor: pointer;
}

button.meal-ingredient-row:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
