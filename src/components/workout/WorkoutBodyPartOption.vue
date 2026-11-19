<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
    /** Marks the currently filtered body part (`aria-selected`). */
    selected?: boolean
  }>(),
  {
    label: 'Všechny partie',
    selected: false,
  },
)

defineEmits<{ select: [] }>()
</script>

<template>
  <button
    type="button"
    role="option"
    class="workout-body-part-option text-body-sm-semibold"
    :aria-selected="selected"
    @click="$emit('select')"
  >
    {{ label }}
  </button>
</template>

<style scoped>
.workout-body-part-option {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  height: 44px;
  padding: 0 var(--space-lg);
  border: 0;
  background: var(--color-white);
  color: var(--color-black-800);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.workout-body-part-option::after {
  position: absolute;
  right: var(--space-lg);
  bottom: 0;
  left: var(--space-lg);
  height: 1px;
  background: var(--color-neutral-300);
  content: '';
}

.workout-body-part-option:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: -2px;
}
</style>
