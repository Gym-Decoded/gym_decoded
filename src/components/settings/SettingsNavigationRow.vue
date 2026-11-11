<script setup lang="ts">
import AppIcon from '../base/AppIcon.vue'

withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
  }>(),
  {
    title: 'Osobní údaje',
    subtitle: 'Jméno, věk a země',
  },
)

const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button type="button" class="settings-navigation-row" @click="emit('click', $event)">
    <span class="settings-navigation-row__text">
      <span class="settings-navigation-row__title text-body-sm-semibold">{{ title }}</span>
      <span class="settings-navigation-row__subtitle text-body-xs">{{ subtitle }}</span>
    </span>
    <span class="settings-navigation-row__chevron">
      <AppIcon class="settings-navigation-row__icon" name="arrow-sm" />
    </span>
  </button>
</template>

<style scoped>
.settings-navigation-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-lg);
  width: 100%;
  height: 60px;
  padding: 0 var(--space-lg);
  border: 0;
  border-radius: var(--radius-md);
  background: var(--color-white);
  text-align: left;
  cursor: pointer;
}

.settings-navigation-row:focus-visible {
  outline: 2px solid var(--color-primary-400);
  outline-offset: 2px;
}

.settings-navigation-row__text {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
  white-space: nowrap;
}

.settings-navigation-row__title {
  overflow: hidden;
  color: var(--color-primary-900);
  text-overflow: ellipsis;
}

.settings-navigation-row__subtitle {
  overflow: hidden;
  color: var(--color-neutral-muted);
  text-overflow: ellipsis;
}

.settings-navigation-row__chevron {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 8px;
  height: 14px;
  color: var(--color-black-900);
}

/* arrow-sm points down in the icon set; the row uses it rotated to point right. */
.settings-navigation-row__icon {
  transform: rotate(-90deg);
}
</style>
