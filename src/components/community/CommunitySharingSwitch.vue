<script setup lang="ts">
const on = defineModel<boolean>({ default: true })

withDefaults(
  defineProps<{
    /** Accessible name – the switch has no visible label of its own. */
    label?: string
    disabled?: boolean
  }>(),
  { label: 'Sdílet s přáteli', disabled: false },
)
</script>

<template>
  <button
    type="button"
    role="switch"
    class="community-sharing-switch"
    :class="{ 'community-sharing-switch--on': on }"
    :aria-checked="on"
    :aria-label="label"
    :disabled="disabled"
    @click="on = !on"
  >
    <span class="community-sharing-switch__knob" aria-hidden="true" />
  </button>
</template>

<style scoped>
.community-sharing-switch {
  position: relative;
  flex-shrink: 0;
  width: 44px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 13px;
  background: var(--color-neutral-200);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.community-sharing-switch--on {
  background: var(--color-primary-main);
}

.community-sharing-switch:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.community-sharing-switch:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.community-sharing-switch__knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--color-white);
  transition: transform 0.15s ease;
}

.community-sharing-switch--on .community-sharing-switch__knob {
  transform: translateX(18px);
}

@media (prefers-reduced-motion: reduce) {
  .community-sharing-switch,
  .community-sharing-switch__knob {
    transition: none;
  }
}
</style>
